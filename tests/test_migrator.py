"""Full migration against an in-process SSH server: password auth, commands, SFTP upload, archive contents."""
import asyncio, json, os, shlex, sys, tarfile, tempfile, pathlib
tmp = pathlib.Path(tempfile.mkdtemp())
os.environ["DB_PATH"] = str(tmp / "t.db")
os.environ["NGINX_CONF_PATH"] = str(tmp / "nginx.conf")
os.environ["SSL_DIR"] = str(tmp / "data" / "ssl")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import asyncssh
from app import migrator, notifier as nt
from app.database import init_db, create_node

root = tmp / "remote"
(root / "tmp").mkdir(parents=True)
data = tmp / "data"
(data / "ssl").mkdir(parents=True, exist_ok=True)
(data / "ssl" / "panel.crt").write_text("CERT")
(data / "backups").mkdir()
(data / "backups" / "old.zip").write_text("skip me")
migrator.DATA_DIR = data
nt.notifier.post = lambda *_: None

RELAY_OK = {"relay_listening": True, "ok": 1, "total": 1, "nodes": [{"name": "NL", "domain": "a.com", "state": "ok", "text": "Работает через релей"}]}
RELAY_BAD = {"relay_listening": True, "ok": 0, "total": 1, "nodes": [{"name": "NL", "domain": "a.com", "state": "error", "text": "нода не отвечает новому IP: проверьте бан"}]}
state = {"existing": False, "commands": [], "archive": None, "ss": "", "ports": {}, "relay": RELAY_OK}


async def fake_probe(host, port, timeout=5):
    return state["ports"].get(port, "open")
migrator.probe_port = fake_probe

# conflict parser: other programs on our ports, our own nginx ignored, python ignored only when replacing our panel
SS = "\n".join([
    'LISTEN 0 4096 0.0.0.0:443 0.0.0.0:* users:(("xray",pid=812,fd=7))',
    'LISTEN 0 511 0.0.0.0:80 0.0.0.0:* users:(("nginx",pid=1,fd=6))',
    'LISTEN 0 128 [::]:22 [::]:* users:(("sshd",pid=5,fd=4))',
    'LISTEN 0 128 *:8000 *:* users:(("python3",pid=9,fd=4))',
])
assert migrator.find_conflicts(SS, [8000, 443, 80], {"nginx"}) == {443: "xray", 8000: "python3"}
assert migrator.find_conflicts(SS, [8000, 443, 80], {"nginx", "python3"}) == {443: "xray"}
assert "ufw allow $p/tcp" in migrator.firewall_cmd([8000, 443, 80]) and "8000 443 80" in migrator.firewall_cmd([8000, 443, 80])


class Server(asyncssh.SSHServer):
    def begin_auth(self, username): return True
    def password_auth_supported(self): return True
    def validate_password(self, username, password): return username == "root" and password == "pw"


class Sftp(asyncssh.SFTPServer):
    def __init__(self, chan): super().__init__(chan, chroot=str(root))


async def shell(process):
    cmd = shlex.split(process.command)[-1]
    state["commands"].append(cmd)
    out, code = "", 0
    if cmd == "id -u":
        out = "0\n"
    elif "os-release" in cmd:
        out = "Debian GNU/Linux 12\nx86_64\n18G\n"
    elif cmd.startswith("ss -ltnpH"):
        out = state["ss"]
    elif "ufw status" in cmd:
        out = "ufw: открыты 8000 443 80\n"
    elif cmd.startswith("test -f"):
        out = "yes\n" if state["existing"] else ""
    elif "log -1" in cmd:
        out = "abc1234 Scheduled automatic backups\n"
    elif cmd.startswith("mkdir -p") and "tar xzf" in cmd:
        tgz = root / "tmp" / "relay-migrate.tgz"
        with tarfile.open(tgz) as tar:
            state["archive"] = {m.name: (tar.extractfile(m).read() if m.isfile() else None) for m in tar.getmembers()}
        tgz.unlink()
    elif "install.sh" in cmd:
        out = "[+] Установка Docker...\n#5 Building image\n[+] Готово: http://1.2.3.4:8000\n"
    elif cmd.startswith("curl"):
        out = "200"
    elif "app.relaycheck" in cmd:
        out = "INFO noise\n" + json.dumps(state["relay"]) + "\n"
    process.stdout.write(out)
    process.exit(code)


async def run(**kw):
    job = migrator.start(**{"host": "127.0.0.1", "username": "root", "password": "pw", "private_key": "",
                            "passphrase": "", "overwrite": False, **kw})
    await migrator._task
    return job


async def main():
    await init_db()
    await create_node(name="NL", domain="a.com", upstream_host="a.com", port=443, country_code="NL")
    server = await asyncssh.create_server(Server, "127.0.0.1", 0, server_host_keys=[asyncssh.generate_private_key("ssh-ed25519")],
                                          process_factory=shell, sftp_factory=Sftp)
    port = server.sockets[0].getsockname()[1]

    job = await run(port=port)
    assert job.state == "done", (job.error, list(job.log))
    assert [s["state"] for s in job.steps] == ["done"] * 8
    assert job.result["relay"]["ok"] == 1 and job.steps[7]["detail"] == "Все 1 через релей"
    assert job.result["ports_ok"] and [p["port"] for p in job.result["ports"]] == [8000, 443, 80], job.result
    assert job.result["firewall"].startswith("ufw")
    assert job.steps[0]["detail"].startswith("SHA256:")
    assert "Debian" in job.steps[1]["detail"] and "abc1234" in job.steps[2]["detail"]
    assert job.result["url"] == "http://127.0.0.1:8000" and job.result["nodes"] == 1
    arc = state["archive"]
    assert arc["data/ssl/panel.crt"] == b"CERT" and "data/relay.db" in arc, arc.keys()
    assert not any(k.startswith("data/backups") for k in arc), arc.keys()
    env = arc[".env"].decode()
    assert "ADMIN_USER=" in env and "SECRET_KEY=" in env and "APP_PORT=8000" in env and "NGINX_CONF_PATH" not in env, env
    assert not any("docker compose down" in c for c in state["commands"])  # fresh server
    assert "pw" not in "\n".join(job.log)  # the password never reaches the log

    bad = await run(port=port, password="nope")
    assert bad.state == "error" and bad.steps[0]["state"] == "error" and "не принял" in bad.error, bad.error

    # something else holds 443 on the new server
    state["ss"] = SS
    busy = await run(port=port)
    assert busy.state == "error" and busy.steps[1]["state"] == "error" and "443 — xray" in busy.error, busy.error
    state["ss"] = ""

    # the hoster blocks 8000: migration finishes with a warning, recheck clears it once the port opens
    state["ports"] = {8000: "filtered"}
    blocked = await run(port=port)
    assert blocked.state == "done" and blocked.steps[6]["state"] == "warn" and not blocked.result["ports_ok"], blocked.steps[6]
    assert "8000 закрыт" in blocked.steps[6]["detail"]
    state["ports"] = {}
    again = await migrator.recheck_ports()
    assert again.result["ports_ok"] and again.steps[6]["state"] == "done"

    # the node drops the new relay IP: migration still finishes, the relay step warns and logs why
    state["relay"] = RELAY_BAD
    dropped = await run(port=port)
    assert dropped.state == "done" and dropped.steps[7]["state"] == "warn" and "0 из 1" in dropped.steps[7]["detail"]
    assert any("NL" in l and "бан" in l for l in dropped.log), list(dropped.log)
    state["relay"] = RELAY_OK

    state["existing"] = True
    taken = await run(port=port)
    assert taken.state == "error" and taken.steps[1]["state"] == "error" and "Перезаписать" in taken.error

    state["commands"].clear()
    over = await run(port=port, overwrite=True)
    assert over.state == "done" and any("docker compose down" in c for c in state["commands"])

    server.close()
    print("migrator ok")

asyncio.run(main())
