"""Checks that every enabled node actually relays through this server.

For each node: where its domain points (DNS), whether the upstream points back at the relay,
whether the node answers from here directly, and whether a TLS handshake with the node's SNI
gets through nginx on the relay port. The difference between "direct" and "through the relay"
says where it breaks. Run as `python -m app.relaycheck` for JSON (used after a migration)."""
import asyncio
import ipaddress
import json
import socket
import ssl
from typing import Any, Dict, List, Optional, Set

import httpx
import psutil

TIMEOUT = 6.0


def local_ips() -> Set[str]:
    ips = set()
    for addrs in psutil.net_if_addrs().values():
        for a in addrs:
            if a.family in (socket.AF_INET, socket.AF_INET6):
                ip = a.address.split("%")[0]
                try:
                    if not ipaddress.ip_address(ip).is_loopback:
                        ips.add(ip)
                except ValueError:
                    pass
    return ips


async def public_ip() -> str:
    """Behind NAT the public address is not on any interface; ask once."""
    try:
        async with httpx.AsyncClient(timeout=4) as client:
            return (await client.get("https://api.ipify.org")).text.strip()
    except Exception:
        return ""


async def resolve(host: str) -> Set[str]:
    try:
        ipaddress.ip_address(host)
        return {host}
    except ValueError:
        pass
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, None, type=socket.SOCK_STREAM)
        return {i[4][0] for i in infos}
    except OSError:
        return set()


async def tcp_probe(host: str, port: int) -> str:
    try:
        _, w = await asyncio.wait_for(asyncio.open_connection(host, port), TIMEOUT)
        w.close()
        return "ok"
    except ConnectionRefusedError:
        return "refused"
    except asyncio.TimeoutError:
        return "timeout"
    except socket.gaierror:
        return "dns"
    except OSError:
        return "unreachable"


async def tls_probe(host: str, port: int, sni: str) -> str:
    """ok: handshake done; fail: connected but TLS broke; anything else: TCP-level result."""
    tcp = await tcp_probe(host, port)
    if tcp != "ok":
        return tcp
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    try:
        _, w = await asyncio.wait_for(asyncio.open_connection(host, port, ssl=ctx, server_hostname=sni), TIMEOUT)
        w.close()
        return "ok"
    except (asyncio.TimeoutError, ssl.SSLError, ConnectionError, OSError):
        return "fail"


def verdict(r: Dict[str, Any], listen_port: int, proxy_protocol: bool, server_ip: str) -> tuple:
    """(state, text): state is ok / warn / error."""
    up = r["upstream"]
    if r["loop"]:
        return "error", f"Адрес ноды {up} указывает на сам релей. Укажите IP ноды, а не домен, который смотрит на релей"
    if r["direct"] == "dns":
        return "error", f"Адрес ноды {up} не резолвится с этого сервера"
    if r["direct"] in ("timeout", "unreachable"):
        ip = f" {server_ip}" if server_ip else ""
        return "error", (f"Нода не отвечает этому серверу на {up}. Скорее всего она не пускает новый IP{ip}: "
                         f"разрешите его в фаерволе ноды и проверьте баны Remnawave (Torrent Blocker, Connection Drop)")
    if r["direct"] == "refused":
        return "error", f"На ноде ничего не слушает {up}: проверьте порт в настройках ноды"
    if r["relay"] in ("refused", "timeout", "unreachable"):
        return "error", f"nginx на этом сервере не принимает соединения на порту {listen_port}: конфиг не применился"
    if r["relay"] != "ok" and r["direct"] == "ok":
        hint = ("в настройках стрима включён PROXY protocol, а нода его, похоже, не ждёт" if proxy_protocol
                else "соединение рвётся на релее")
        return "error", f"Напрямую нода отвечает, а через релей нет: {hint}"
    if r["relay"] != "ok":
        return "warn", f"Нода принимает соединение, но TLS с SNI {r['domain']} не проходит ни напрямую, ни через релей. Проверьте домен ноды (serverNames в Reality)"
    if r["dns_here"] is False:
        dns = ", ".join(r["dns"]) or "никуда"
        return "warn", f"Через релей работает, но домен {r['domain']} указывает на {dns}, а не на этот сервер: клиенты идут не сюда. Обновите A-запись"
    return "ok", "Работает через релей"


async def check_node(node: Dict[str, Any], listen_port: int, ips: Set[str], proxy_protocol: bool, server_ip: str) -> Dict[str, Any]:
    domain = node["domain"].strip().lower()
    host, port = node["upstream_host"].strip(), int(node["port"])
    dns, up_ips = await asyncio.gather(resolve(domain), resolve(host))
    r: Dict[str, Any] = {
        "id": node["id"], "name": node["name"], "domain": domain, "upstream": f"{host}:{port}",
        "dns": sorted(dns), "dns_here": bool(dns & ips) if dns else False,
        "loop": bool(up_ips & ips),
    }
    if r["loop"]:
        r["direct"] = r["relay"] = "skip"
    else:
        # with PROXY protocol on, the node expects a header first, so a direct TLS check can only fail: test TCP only
        direct_probe = tcp_probe(host, port) if proxy_protocol else tls_probe(host, port, domain)
        r["direct"], r["relay"] = await asyncio.gather(direct_probe, tls_probe("127.0.0.1", listen_port, domain))
    r["state"], r["text"] = verdict(r, listen_port, proxy_protocol, server_ip)
    return r


async def run_check() -> Dict[str, Any]:
    from app.database import get_enabled_nodes, get_stream_settings
    from app.nginx_manager import last_apply

    nodes = await get_enabled_nodes()
    st = await get_stream_settings()
    listen_port = int(st["listen_port"])
    ips = local_ips()
    pub = await public_ip()
    if pub:
        ips.add(pub)
    relay_port = await tcp_probe("127.0.0.1", listen_port)
    sem = asyncio.Semaphore(10)

    async def one(n):
        async with sem:
            return await check_node(n, listen_port, ips, bool(st["proxy_protocol"]), pub)

    results: List[Dict[str, Any]] = await asyncio.gather(*(one(n) for n in nodes))
    return {
        "server_ip": pub or next(iter(sorted(ips)), ""),
        "listen_port": listen_port,
        "relay_listening": relay_port == "ok",
        "nginx": {"ok": last_apply["ok"], "message": last_apply["message"], "skipped": last_apply["skipped"]},
        "nodes": results,
        "ok": sum(1 for r in results if r["state"] == "ok"),
        "total": len(results),
    }


if __name__ == "__main__":
    print(json.dumps(asyncio.run(run_check()), ensure_ascii=False))
