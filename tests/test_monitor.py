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

    # ping: DNS is looked up once, and a DNS failure later does not break a node that answers
    server = await asyncio.start_server(lambda r, w: w.close(), "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]
    ok, ms, err = await m.check_node_reachability("localhost", port)
    assert ok and ms is not None and m.dns_cache["localhost"][0] == "127.0.0.1", (ok, err)
    m.dns_cache["node.invalid"] = ("127.0.0.1", 0)  # expired, and the name no longer resolves
    assert (await m.check_node_reachability("node.invalid", port))[0]
    assert (await m.check_node_reachability("other.invalid", port))[2] == "адрес ноды не находится в DNS"
    server.close()
    assert mon.ping_error(asyncio.TimeoutError()).startswith("нет ответа")

    # one failed check is loss, three in a row are an outage, one success brings the node back
    res = [(True, 40.0, "")]
    async def fake(host, port, timeout=0): return res[0]
    m.check_node_reachability = fake
    nm = m.metrics[1]
    await m.tick()
    assert nm.status == "online" and nm.ping_ms == 40.0
    res[0] = (False, None, "нет ответа")
    await m.tick(); await m.tick()
    n = m.get_snapshot(await get_all_nodes())["nodes"][0]
    assert n["status"] == "online" and n["ping_ms"] == 40.0 and n["ping_loss"] == 67 and n["history"][-1]["ping"] is None, n
    await m.tick()
    n = m.get_snapshot(await get_all_nodes())["nodes"][0]
    assert n["status"] == "offline" and n["ping_ms"] is None and n["ping_error"] == "нет ответа", n
    res[0] = (True, 41.0, "")
    await m.tick()
    assert nm.status == "online" and nm.fails == 0 and nm.ping_error == ""
    print("monitor ok")
asyncio.run(main())
