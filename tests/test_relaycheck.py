import asyncio, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import nginx_manager
from app.relaycheck import verdict


def v(**kw):
    r = {"upstream": "n.com:443", "domain": "a.com", "loop": False, "direct": "ok", "relay": "ok", "dns_here": True, "dns": ["5.5.5.5"], **kw}
    return verdict(r, 443, False, "9.9.9.9")


assert v() == ("ok", "Работает через релей")
assert v(loop=True)[0] == "error" and "сам релей" in v(loop=True)[1]
assert v(direct="dns")[0] == "error"
s, t = v(direct="timeout", relay="timeout")
assert s == "error" and "9.9.9.9" in t and "Torrent Blocker" in t  # node drops the new IP
assert "ничего не слушает" in v(direct="refused")[1]
assert "не принимает соединения на порту 443" in v(relay="refused")[1]
assert "Напрямую нода отвечает" in v(relay="fail")[1]
assert v(direct="fail", relay="fail")[0] == "warn"
assert v(dns_here=False)[0] == "warn" and "A-запись" in v(dns_here=False)[1]

# a node whose upstream does not resolve is dropped instead of taking the whole relay down
nodes = [{"name": "ok", "upstream_host": "1.2.3.4", "port": 443}, {"name": "gone", "upstream_host": "dead.example", "port": 443}]
applied = []


async def fake_apply(ns):
    applied.append([n["name"] for n in ns])
    if any(n["name"] == "gone" for n in ns):
        return False, 'nginx: [emerg] host not found in upstream "dead.example:443" in /tmp/x'
    return True, "Конфиг применён"


async def fake_nodes():
    return list(nodes)

nginx_manager._apply_nodes = fake_apply
nginx_manager.get_enabled_nodes = fake_nodes
ok, msg = asyncio.run(nginx_manager.apply_nginx_config())
assert ok and applied == [["ok", "gone"], ["ok"]], applied
assert "gone (dead.example)" in msg and nginx_manager.last_apply["skipped"] == ["gone"]
print("relaycheck ok")
