"""Moves the panel to another server over SSH: installs it there from git,
copies data (nodes, settings, certificates) and the login, starts it and checks it answers.

Server credentials live only in the running coroutine: they are never stored or logged."""
import asyncio
import io
import logging
import os
import shlex
import sqlite3
import tarfile
import tempfile
import time
import uuid
from collections import deque
from pathlib import Path
from typing import Any, Callable, Dict, Optional

import asyncssh

from app import config

logger = logging.getLogger("nginx_relay")

REPO_URL = os.getenv("RELAY_REPO_URL", "https://github.com/faidychka/nginxRelayer.git")
REMOTE_DIR = "/opt/nginxRelayer"
REMOTE_TMP = "/tmp/relay-migrate.tgz"
DATA_DIR = config.BASE_DIR / "data"
# .env keys carried over; paths (DB/nginx) are deployment-specific and keep their defaults
ENV_KEYS = ("APP_HOST", "MONITOR_INTERVAL", "LOG_MAX_MB", "RELAY_REPO_URL")

STEPS = (
    ("connect", "Подключение"),
    ("check", "Проверка сервера"),
    ("code", "Загрузка панели"),
    ("data", "Перенос данных"),
    ("start", "Установка и запуск"),
    ("verify", "Проверка панели"),
)


class StepError(Exception):
    pass


class Job:
    def __init__(self, host: str, port: int):
        self.id = uuid.uuid4().hex[:8]
        self.host, self.port = host, port
        self.steps = [{"key": k, "title": t, "state": "pending", "detail": ""} for k, t in STEPS]
        self.log: deque = deque(maxlen=400)
        self.state = "running"
        self.error = ""
        self.result: Dict[str, Any] = {}
        self.progress = 0.0  # share of the current step, for the upload
        self.started = time.time()
        self.finished: Optional[float] = None
        self._cur: Optional[Dict[str, Any]] = None

    def begin(self, key: str, detail: str = ""):
        self._cur = next(s for s in self.steps if s["key"] == key)
        self._cur.update(state="running", detail=detail)
        self.progress = 0.0
        self.add_log(f"── {self._cur['title']}")

    def detail(self, text: str):
        if self._cur:
            self._cur["detail"] = text

    def done(self, detail: Optional[str] = None):
        if self._cur:
            self._cur["state"] = "done"
            if detail is not None:
                self._cur["detail"] = detail
        self.progress = 0.0

    def fail(self, message: str, state: str = "error"):
        if self._cur:
            self._cur.update(state="error", detail=message)
        self.state, self.error, self.finished = state, message, time.time()
        self.add_log(f"✕ {message}")

    def add_log(self, line: str):
        self.log.append(line.rstrip()[:400])

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id, "host": self.host, "state": self.state, "error": self.error,
            "steps": self.steps, "log": list(self.log), "result": self.result, "progress": round(self.progress, 3),
            "elapsed": int((self.finished or time.time()) - self.started),
        }


current: Optional[Job] = None
_task: Optional[asyncio.Task] = None


class Remote:
    """Runs commands as root: directly, or through passwordless sudo."""

    def __init__(self, conn: asyncssh.SSHClientConnection, job: Job):
        self.conn, self.job, self.sudo = conn, job, False

    def _wrap(self, cmd: str) -> str:
        return ("sudo -n sh -c " if self.sudo else "sh -c ") + shlex.quote(cmd)

    async def run(self, cmd: str, check: bool = True, timeout: float = 300,
                  on_line: Optional[Callable[[str], None]] = None, quiet: bool = False) -> str:
        if not quiet:
            self.job.add_log(f"$ {cmd}")
        out = []

        async def pump(proc):
            async for line in proc.stdout:
                out.append(line)
                if not quiet:
                    self.job.add_log(line)
                if on_line:
                    on_line(line)

        async with self.conn.create_process(self._wrap(cmd), stderr=asyncssh.STDOUT) as proc:
            try:
                await asyncio.wait_for(pump(proc), timeout)
            except asyncio.TimeoutError:
                proc.kill()
                raise StepError(f"Команда не уложилась в {int(timeout)} с")
            await proc.wait()
        text = "".join(out)
        if check and proc.returncode != 0:
            tail = text.strip().splitlines()[-1] if text.strip() else f"код {proc.returncode}"
            raise StepError(tail)
        return text


def render_env() -> str:
    lines = [
        f"ADMIN_USER={config.ADMIN_USER}",
        f"ADMIN_PASSWORD={config.ADMIN_PASSWORD}",
        f"SECRET_KEY={config.SECRET_KEY}",
        f"APP_PORT={config.APP_PORT}",
    ]
    lines += [f"{k}={os.environ[k]}" for k in ENV_KEYS if os.environ.get(k)]
    return "\n".join(lines) + "\n"


def build_archive() -> Path:
    """data/ (without backups and the live db) + a consistent db snapshot + .env, as one tar.gz."""
    fd, name = tempfile.mkstemp(suffix=".tgz")
    os.close(fd)
    archive = Path(name)
    with tempfile.TemporaryDirectory() as tmp:
        snap = Path(tmp) / "relay.db"
        src = sqlite3.connect(config.DB_PATH)
        dst = sqlite3.connect(snap)
        with dst:
            src.backup(dst)
        src.close()
        dst.close()
        with tarfile.open(archive, "w:gz") as tar:
            tar.add(snap, "data/relay.db")
            if DATA_DIR.exists():
                for p in sorted(DATA_DIR.iterdir()):
                    if p.name == "backups" or p.name.startswith("relay.db"):
                        continue
                    tar.add(p, f"data/{p.name}")
            if config.SSL_DIR.exists() and DATA_DIR not in config.SSL_DIR.parents:
                tar.add(config.SSL_DIR, "data/ssl")
            env = render_env().encode()
            info = tarfile.TarInfo(".env")
            info.size, info.mode, info.mtime = len(env), 0o600, int(time.time())
            tar.addfile(info, io.BytesIO(env))
    return archive


def _fmt_size(n: int) -> str:
    return f"{n / 1024:.0f} KB" if n < 1024 * 1024 else f"{n / 1024 / 1024:.1f} MB"


async def _migrate(job: Job, host: str, port: int, username: str, password: str,
                   private_key: str, passphrase: str, overwrite: bool):
    from app import notifier as notifier_mod
    from app.database import get_all_nodes, get_panel_settings

    conn = None
    archive = None
    try:
        # 1. connect
        job.begin("connect", f"{username}@{host}:{port}")
        opts: Dict[str, Any] = dict(host=host, port=port, username=username, known_hosts=None,
                                    agent_path=None, connect_timeout=20)
        if private_key.strip():
            try:
                opts["client_keys"] = [asyncssh.import_private_key(private_key.strip() + "\n", passphrase or None)]
            except (asyncssh.KeyImportError, ValueError):
                raise StepError("Не удалось прочитать SSH-ключ (или неверная фраза-пароль)")
            opts["password"] = password or None
        else:
            opts["client_keys"] = ()
            opts["password"] = password
        try:
            conn = await asyncssh.connect(**opts)
        except asyncssh.PermissionDenied:
            raise StepError("Сервер не принял логин, пароль или ключ")
        except (OSError, asyncio.TimeoutError, asyncssh.Error) as e:
            raise StepError(f"Не удалось подключиться: {e}")
        fp = conn.get_server_host_key().get_fingerprint()
        job.add_log(f"Ключ сервера: {fp}")
        job.done(fp)
        r = Remote(conn, job)

        # 2. check
        job.begin("check")
        uid = (await r.run("id -u", quiet=True)).strip()
        if uid != "0":
            r.sudo = True
            try:
                await r.run("true", quiet=True)
            except StepError:
                raise StepError("Нужен root или пользователь с sudo без пароля")
        info = (await r.run('. /etc/os-release 2>/dev/null; echo "${PRETTY_NAME:-Linux}"; uname -m; '
                            'df -h / | awk \'NR==2{print $4}\'', quiet=True)).split("\n")
        os_name, arch, free = (info + ["", "", ""])[:3]
        job.add_log(f"{os_name} · {arch} · свободно {free}")
        existing = (await r.run(f"test -f {REMOTE_DIR}/data/relay.db && echo yes || true", quiet=True)).strip() == "yes"
        if existing and not overwrite:
            raise StepError("Там уже стоит панель. Включите «Перезаписать», чтобы заменить её данные")
        job.done(f"{os_name} · {arch} · {'root' if not r.sudo else 'sudo'} · свободно {free}")

        # 3. code
        job.begin("code", "git и curl")
        await r.run("command -v git >/dev/null && command -v curl >/dev/null || "
                    "{ if command -v apt-get >/dev/null; then apt-get update -qq && "
                    "DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git curl ca-certificates; "
                    "elif command -v dnf >/dev/null; then dnf install -y -q git curl; "
                    "else yum install -y -q git curl; fi; }", timeout=600)
        job.detail("Клонирование репозитория")
        await r.run(f"if [ -d {REMOTE_DIR}/.git ]; then git -C {REMOTE_DIR} pull --ff-only; "
                    f"else git clone --depth 1 {shlex.quote(REPO_URL)} {REMOTE_DIR}; fi", timeout=600)
        rev = (await r.run(f"git -C {REMOTE_DIR} log -1 --format='%h %s'", quiet=True)).strip()
        job.done(rev)

        # 4. data
        job.begin("data", "Упаковка")
        archive = await asyncio.to_thread(build_archive)
        size = archive.stat().st_size
        job.detail(f"Отправка {_fmt_size(size)}")
        if existing:
            await r.run(f"cd {REMOTE_DIR} && docker compose down || true", timeout=300)

        def progress(_src, _dst, copied, total):
            job.progress = copied / total if total else 1.0

        async with conn.start_sftp_client() as sftp:
            await sftp.put(str(archive), REMOTE_TMP, progress_handler=progress)
        await r.run(f"mkdir -p {REMOTE_DIR} && tar xzf {REMOTE_TMP} -C {REMOTE_DIR} && "
                    f"rm -f {REMOTE_TMP} && chmod 600 {REMOTE_DIR}/.env")
        nodes = await get_all_nodes()
        job.done(f"{len(nodes)} нод, настройки, сертификаты, логин · {_fmt_size(size)}")

        # 5. start
        job.begin("start", "Docker и сборка образа, обычно 2–5 минут")

        def on_line(line: str):
            line = line.strip()
            if line.startswith("[+]") or line.startswith("[!]"):
                job.detail(line[3:].strip())
            elif "Building" in line or line.startswith("#"):
                job.detail("Сборка образа…")

        await r.run(f"cd {REMOTE_DIR} && bash install.sh", timeout=1800, on_line=on_line)
        job.done("Контейнер запущен")

        # 6. verify
        job.begin("verify", "Ждём ответа панели")
        url = f"http://{host}:{config.APP_PORT}"
        for attempt in range(60):
            code = (await r.run(f"curl -s -o /dev/null -w '%{{http_code}}' http://127.0.0.1:{config.APP_PORT}/login || true",
                                check=False, quiet=True)).strip()
            if code == "200":
                break
            job.detail(f"Ждём ответа панели · {attempt * 2} с")
            await asyncio.sleep(2)
        else:
            raise StepError("Панель не ответила за 2 минуты. Посмотрите журнал: docker compose logs")
        job.done(f"Отвечает · {url}")

        panel = await get_panel_settings()
        job.result = {
            "url": url,
            "panel_domain": panel.get("domain", "") if panel.get("enabled") else "",
            "nodes": len(nodes),
            "user": config.ADMIN_USER,
        }
        job.state, job.finished = "done", time.time()
        job.add_log(f"✓ Готово: {url}")
        await notifier_mod.panel_event("Панель перенесена", f"Новый сервер: {url}. Нод: {len(nodes)}")
    except asyncio.CancelledError:
        job.fail("Перенос отменён", state="cancelled")
    except StepError as e:
        job.fail(str(e))
        await notifier_mod.panel_event("Перенос не удался", f"{host}: {e}", ok=False)
    except Exception as e:
        logger.exception("Migration failed")
        job.fail(f"Ошибка: {e}")
        await notifier_mod.panel_event("Перенос не удался", f"{host}: {e}", ok=False)
    finally:
        if conn:
            conn.close()
        if archive:
            archive.unlink(missing_ok=True)


def start(host: str, port: int, username: str, password: str, private_key: str,
          passphrase: str, overwrite: bool) -> Job:
    global current, _task
    if current and current.state == "running":
        raise RuntimeError("Перенос уже идёт")
    current = Job(host, port)
    _task = asyncio.create_task(_migrate(current, host, port, username, password, private_key, passphrase, overwrite))
    return current


def cancel() -> bool:
    if _task and not _task.done():
        _task.cancel()
        return True
    return False
