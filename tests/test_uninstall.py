import asyncio, os, pathlib, sys, tempfile, threading, time
os.environ["ADMIN_PASSWORD"] = "pw-test"
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from fastapi.testclient import TestClient
from app import main, backup_manager
from app.auth import create_session_token
from app.config import ADMIN_USER, SESSION_COOKIE_NAME
from app.database import init_db

asyncio.run(init_db())
tmp = pathlib.Path(tempfile.mkdtemp())
main.UNINSTALL_FLAG = tmp / ".uninstall"
backup_manager.BACKUPS_DIR = tmp
main.UNINSTALL_WAIT = 1
client = TestClient(main.app, cookies={SESSION_COOKIE_NAME: create_session_token(ADMIN_USER)})


def post(**kw):
    return client.post("/api/uninstall", json={"password": "pw-test", **kw})

r = post(password="wrong")
assert r.status_code == 403 and not main.UNINSTALL_FLAG.exists()

# Telegram is not set up: the backup cannot go out, so nothing is deleted
r = post(send_backup=True)
assert r.status_code == 502 and "удаление отменено" in r.json()["detail"] and not main.UNINSTALL_FLAG.exists()

# no host hook: the panel gives the command and does not leave the flag behind
r = post()
assert r.json()["ok"] is False and "uninstall.sh" in r.json()["command"] and not main.UNINSTALL_FLAG.exists()


# the host hook picks up the flag (uninstall.sh removes it first)
def hook():
    while not main.UNINSTALL_FLAG.exists():
        time.sleep(0.05)
    main.UNINSTALL_FLAG.unlink()

threading.Thread(target=hook, daemon=True).start()
assert post().json() == {"ok": True}
print("uninstall ok")
