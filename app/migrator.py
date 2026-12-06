"""Moves the panel to another server over SSH: installs it there from git,
copies data (nodes, settings, certificates) and the login, starts it and checks it answers.

Server credentials live only in the running coroutine: they are never stored or logged."""
import asyncio
import io
import json
import logging
import os
import re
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
    ("network", "Доступность извне"),
    ("relay", "Ноды через новый сервер"),
)
# processes that may hold our ports: system nginx is stopped by install.sh, our own panel is replaced
OWN_PROCESSES = {"nginx"}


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

    def done(self, detail: Optional[str] = None, state: str = "done"):
        if self._cur:
            self._cur["state"] = state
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


async def needed_ports() -> list:
    """(port, purpose, required): the panel, the SNI relay and port 80 for Let's Encrypt."""
    from app.database import get_stream_settings
    stream_port = int((await get_stream_settings())["listen_port"])
    out, seen = [], set()
    for port, purpose, required in ((config.APP_PORT, "панель", True), (stream_port, "ноды", True), (80, "Let's Encrypt", False)):
        if port not in seen:
            seen.add(port)
            out.append({"port": port, "purpose": purpose, "required": required})
    return out


def find_conflicts(ss_output: str, ports: list, ignore: set) -> Dict[int, str]:
    """Ports from `ss -ltnpH` that something else already listens on: {port: "xray, caddy"}."""
    taken: Dict[int, set] = {}
    for line in ss_output.splitlines():
        cols = line.split()
        if len(cols) < 4:
            continue
        try:
            port = int(cols[3].rsplit(":", 1)[1])
        except (IndexError, ValueError):
            continue
        if port not in ports:
            continue
        names = set(re.findall(r'\(\("([^"]+)"', line)) or {"неизвестный процесс"}
        names -= ignore
        if names:
            taken.setdefault(port, set()).update(names)
    return {p: ", ".join(sorted(n)) for p, n in taken.items()}


def firewall_cmd(ports: list) -> str:
    """Opens the ports in whichever firewall is active; prints what it did."""
    ps = " ".join(str(p) for p in ports)
    return (
        "if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q 'Status: active'; then "
        f"for p in {ps}; do ufw allow $p/tcp >/dev/null; done; echo 'ufw: открыты {ps}'; "
        "elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state 2>/dev/null | grep -q running; then "
        f"for p in {ps}; do firewall-cmd -q --permanent --add-port=$p/tcp; done; firewall-cmd -q --reload; echo 'firewalld: открыты {ps}'; "
        "elif command -v iptables >/dev/null 2>&1 && iptables -S INPUT 2>/dev/null | grep -q -- '-P INPUT DROP'; then "
        f"for p in {ps}; do iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport $p -j ACCEPT; done; "
        f"echo 'iptables: открыты {ps}'; "
        "else echo 'фаервол на сервере не включён'; fi"
    )


async def probe_port(host: str, port: int, timeout: float = 5) -> str:
    """open: accepts connections; refused: reachable but nothing listens; filtered: no answer (firewall)."""
    try:
        _, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout)
        writer.close()
        return "open"
    except ConnectionRefusedError:
        return "refused"
    except (asyncio.TimeoutError, OSError):
        return "filtered"


async def probe_ports(host: str, ports: list, retries: int = 2) -> list:
    results = []
    for item in ports:
        status = "filtered"
        for attempt in range(retries):
            status = await probe_port(host, item["port"])
            if status == "open" or attempt == retries - 1:
                break
            await asyncio.sleep(2)
        results.append({**item, "status": status})
    return results


def ports_summary(results: list) -> tuple:
    """(ok, detail): ok is False if a required port is not reachable."""
    marks = {"open": "открыт", "refused": "не слушает", "filtered": "закрыт"}
    ok = all(r["status"] == "open" for r in results if r["required"])
    return ok, " · ".join(f"{r['port']} {marks[r['status']]}" for r in results)


async def recheck_ports() -> Optional[Job]:
    """Re-probes the new server's ports after the user opened them at the hoster."""
    job = current
    if not job or job.state != "done" or "ports" not in job.result:
        return None
    results = await probe_ports(job.host, [{k: r[k] for k in ("port", "purpose", "required")} for r in job.result["ports"]], retries=1)
    ok, detail = ports_summary(results)
    job.result.update(ports=results, ports_ok=ok)
    step = next(s for s in job.steps if s["key"] == "network")
    step.update(state="done" if ok else "warn", detail=detail)
    job.add_log(f"Повторная проверка портов: {detail}")
    return job


def _fmt_size(n: int) -> str:
    return f"{n / 1024:.0f} KB" if n < 1024 * 1024 else f"{n / 1024 / 1024:.1f} MB"


async def remote_relay_check(r: "Remote") -> Optional[Dict[str, Any]]:
    """Runs app.relaycheck inside the new container. nginx may still be coming up, so wait for it to listen."""
    data = None
    for _ in range(6):
        out = await r.run("docker exec nginx-relayer python -m app.relaycheck", check=False, quiet=True, timeout=120)
        line = next((l for l in reversed(out.splitlines()) if l.startswith("{")), "")
        try:
            data = json.loads(line)
        except ValueError:
            data = None
        if data and data["relay_listening"]:
            break
        await asyncio.sleep(5)
    return data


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
        ports = await needed_ports()
        ss = await r.run("ss -ltnpH 2>/dev/null || true", quiet=True)
        ignore = OWN_PROCESSES | ({"python", "python3"} if existing else set())
        conflicts = find_conflicts(ss, [p["port"] for p in ports], ignore)
        if conflicts:
            busy = "; ".join(f"{p} — {who}" for p, who in sorted(conflicts.items()))
            raise StepError(f"Нужные порты заняты: {busy}. Остановите эти программы или перенесите их на другие порты")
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

        # 7. network: open the firewall on the server, then knock on every port from here
        job.begin("network", "Фаервол")
        fw = (await r.run(firewall_cmd([p["port"] for p in ports]), check=False)).strip()
        job.detail(f"Проверяем порты снаружи · {fw}" if fw else "Проверяем порты снаружи")
        results = await probe_ports(host, ports)
        ok, detail = ports_summary(results)
        job.add_log(f"Порты снаружи: {detail}")
        job.done(detail, state="done" if ok else "warn")

        # 8. relay: from the new server, check every node directly and through its own nginx
        job.begin("relay", "Проверяем ноды с нового сервера")
        relay = await remote_relay_check(r)
        if relay is None:
            job.done("Не удалось проверить: docker exec nginx-relayer python -m app.relaycheck", state="warn")
        else:
            bad = [n for n in relay["nodes"] if n["state"] != "ok"]
            for n in bad:
                job.add_log(f"✗ {n['name']} ({n['domain']}): {n['text']}")
            job.done(f"Работают {relay['ok']} из {relay['total']}" if bad or not relay["relay_listening"]
                     else f"Все {relay['total']} через релей",
                     state="warn" if bad or not relay["relay_listening"] else "done")

        panel = await get_panel_settings()
        job.result = {
            "url": url,
            "panel_domain": panel.get("domain", "") if panel.get("enabled") else "",
            "nodes": len(nodes),
            "user": config.ADMIN_USER,
            "ports": results,
            "ports_ok": ok,
            "firewall": fw,
            "relay": relay,
        }
        job.state, job.finished = "done", time.time()
        job.add_log(f"✓ Готово: {url}")
        await notifier_mod.panel_event("Панель перенесена" if ok else "Панель перенесена, но порты закрыты",
                                       f"Новый сервер: {url}. Нод: {len(nodes)}. Порты: {detail}", ok=ok)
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
