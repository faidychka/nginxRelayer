import asyncio, os, sys, tempfile, pathlib
from datetime import datetime
from zoneinfo import ZoneInfo
tmp = pathlib.Path(tempfile.mkdtemp())
os.environ["DB_PATH"] = str(tmp / "t.db")
os.environ["NGINX_CONF_PATH"] = str(tmp / "nginx.conf")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import backup_manager as bm
from app.database import init_db

bm.BACKUPS_DIR = tmp / "backups"
bm.BACKUPS_DIR.mkdir()
tz = ZoneInfo("Europe/Moscow")
at = lambda d, h, m=0: datetime(2026, 12, d, h, m, tzinfo=tz)

# slots: daily at 03:00, every 6 h from 03:00, weekly on Mondays (7 Dec 2026 is a Monday)
assert bm._last_slot(at(5, 2), "03:00", 24) == at(4, 3)
assert bm._last_slot(at(5, 3), "03:00", 24) == at(5, 3)
assert bm._last_slot(at(5, 14), "03:00", 6) == at(5, 9)
assert bm._last_slot(at(9, 12), "03:00", 168) == at(7, 3)


async def main():
    await init_db()
    assert await bm.run_scheduled_backup(at(5, 4)) is None  # off by default
    await bm.save_backup_schedule(True, "03:00", 24, 2, "Europe/Moscow")

    assert await bm.run_scheduled_backup(at(5, 4)) is not None   # today's 03:00 run is due
    assert await bm.run_scheduled_backup(at(5, 5)) is None       # already done
    assert await bm.run_scheduled_backup(at(6, 2, 59)) is None   # not yet
    (bm.BACKUPS_DIR / "relay_backup_manual.zip").write_bytes(b"x")
    for day in (6, 7, 8):
        r = await bm.run_scheduled_backup(at(day, 3, 0))
        assert r and r["filename"].startswith(bm.AUTO_PREFIX), r
        await asyncio.sleep(1.1)  # filenames carry seconds

    autos = list(bm.BACKUPS_DIR.glob(bm.AUTO_PREFIX + "*.zip"))
    assert len(autos) == 2, autos                                 # keep=2 pruned the oldest
    assert (bm.BACKUPS_DIR / "relay_backup_manual.zip").exists()  # manual backups untouched

    cfg = await bm.get_backup_schedule()
    assert cfg["enabled"] and cfg["interval_h"] == 24 and cfg["next_run"].endswith("03:00"), cfg
    try:
        await bm.save_backup_schedule(True, "03:00", 5, 2, "Europe/Moscow")
        raise AssertionError("interval 5 accepted")
    except ValueError:
        pass
    print("backup schedule ok")

asyncio.run(main())
