import asyncio, os, sys, tempfile, pathlib
tmp = pathlib.Path(tempfile.mkdtemp())
os.environ["NGINX_LOG_PATH"] = str(tmp / "stream.log")
os.environ["DB_PATH"] = str(tmp / "t.db")
os.environ["LOG_MAX_MB"] = "0"  # truncate after every full read
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import monitor as mon
from app.database import init_db, create_node, get_all_nodes

async def main():
    await init_db()
    await create_node(name="a", domain="a.com", upstream_host="a.com", port=443, country_code="XX")
    m = mon.SystemMonitor()
    await m.init_metrics()
    log = pathlib.Path(os.environ["NGINX_LOG_PATH"])
    log.write_bytes(b"a.com 200 100 50 1.0 1.1.1.1 [x]\nb.com 200 9 9 1 2.2.2.2\na.com 502 0 0 0 3.3.3.3 [x]\na.com 200 7")
    d = m.parse_nginx_log_delta()
    assert d == {"a.com": {"rx": 50, "tx": 100}}, d
    nm = m.metrics[1]
    assert nm.total_sessions == 2 and nm.error_sessions == 1 and len(nm.clients) == 2
    # partial line kept, file not truncated yet (size != offset)
    assert log.stat().st_size > 0
    with open(log, "ab") as f: f.write(b" 3 0.5 1.1.1.1\n")
    d = m.parse_nginx_log_delta()
    assert d == {"a.com": {"rx": 3, "tx": 7}}, d
    assert log.stat().st_size == 0 and m.log_file_offset == 0  # self-truncated
    with open(log, "ab") as f: f.write(b"a.com 200 1 2 0.1 4.4.4.4\n")
    assert m.parse_nginx_log_delta() == {"a.com": {"rx": 2, "tx": 1}}
    snap = m.get_snapshot(await get_all_nodes())
    n = snap["nodes"][0]
    assert n["unique_clients"] == 3 and n["top_clients"][0]["ip"] == "1.1.1.1"
    print("monitor ok")
asyncio.run(main())
