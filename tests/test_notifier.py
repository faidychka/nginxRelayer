import asyncio, os, sys, tempfile, pathlib
tmp = pathlib.Path(tempfile.mkdtemp())
os.environ["NGINX_LOG_PATH"] = str(tmp / "stream.log")
os.environ["DB_PATH"] = str(tmp / "t.db")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import monitor as mon, notifier as nt
from app.database import init_db, create_node, set_setting


async def main():
    await init_db()
    await create_node(name="NL", domain="a.com", upstream_host="a.com", port=443, country_code="NL")
    await create_node(name="DE", domain="b.com", upstream_host="b.com", port=443, country_code="DE")
    sent = []
    nt.notifier.post = sent.append  # capture instead of calling Telegram
    m = mon.SystemMonitor()
    await m.init_metrics()

    # node 1 answers, node 2 fails; time is faked so 30 s pass between ticks
    up = {1: True, 2: False}
    async def check(host, port, timeout=0):
        return (True, 20.0, "") if up[1 if host == "a.com" else 2] else (False, None, "нет ответа")
    m.check_node_reachability = check
    clock = [1000.0]
    mon.time.time = lambda: clock[0]
    pathlib.Path(os.environ["NGINX_LOG_PATH"]).write_text("")

    await m.tick()                      # node 2: first failure, no alert yet
    assert not sent, sent
    clock[0] += nt.DOWN_AFTER + 1
    await m.tick()                      # down long enough: one alert
    assert len(sent) == 1 and "DE не отвечает" in sent[0][0]["text"], sent
    clock[0] += 10
    await m.tick()                      # still down: no repeat
    assert len(sent) == 1
    up[2] = True
    clock[0] += 5
    await m.tick()                      # recovered
    assert len(sent) == 2 and "снова в сети" in sent[1][0]["text"]
    assert m.metrics[2].day_incidents == 1 and m.metrics[2].day_downtime >= nt.DOWN_AFTER

    # alerts can be switched off
    await set_setting("tg_notify_nodes", "0")
    up[2] = False
    for _ in range(3):
        clock[0] += 20
        await m.tick()
    assert len(sent) == 2

    # traffic + report
    with open(os.environ["NGINX_LOG_PATH"], "a") as f:
        f.write("a.com 200 5000 1000 3.0 10.0.0.1\na.com 200 100 100 1.0 10.0.0.2\nb.com 502 0 0 0 10.0.0.3\n")
    clock[0] += 2
    await m.tick()
    blocks = await nt.build_daily_report(m)
    text = str(blocks)
    assert "NL — 6.1 KB" in text and "10.0.x.x" in text and "Лидеры" in text, text
    out = nt.blocks_to_html(blocks)
    assert "<pre>" in out and "<blockquote expandable>" in out and "<tg-time" in out, out
    m.reset_day()
    assert m.metrics[1].day_rx == 0 and m.metrics[1].day_sessions == 0
    print("notifier ok")

asyncio.run(main())
