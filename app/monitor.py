import asyncio
import errno
import logging
import socket
import time
import os
from collections import deque
from typing import Dict, Any, List, Optional, Tuple
from app.config import NGINX_LOG_PATH, MONITOR_INTERVAL, LOG_MAX_BYTES
from app.database import get_all_nodes, update_traffic_totals
from app.sysstats import sysstats, HISTORY_POINTS
from app import notifier as notifier_mod

logger = logging.getLogger("nginx_relay.monitor")
READ_CHUNK = 8 * 1024 * 1024  # max log bytes parsed per tick, rest is picked up next tick
MAX_TRACKED_IPS = 5000
PING_TIMEOUT = 4.0          # covers two lost SYNs: Linux resends after 1 s and 3 s
PING_TIMEOUT_OFFLINE = 1.5  # a node already known to be down must not slow every tick
FAILS_TO_OFFLINE = 3
DNS_TTL, DNS_RETRY = 300, 30


def conntrack_usage() -> Optional[float]:
    """Share of the kernel connection table in use; when it is full, new packets are dropped."""
    try:
        base = "/proc/sys/net/netfilter/nf_conntrack_"
        with open(base + "count") as c, open(base + "max") as m:
            return int(c.read()) / int(m.read())
    except (OSError, ValueError, ZeroDivisionError):
        return None


def ping_error(e: BaseException) -> str:
    if isinstance(e, socket.gaierror):
        return "адрес ноды не находится в DNS"
    if isinstance(e, (TimeoutError, asyncio.TimeoutError)):  # separate classes before Python 3.11
        usage = conntrack_usage()
        if usage and usage >= 0.95:
            return f"нет ответа, таблица соединений релея заполнена на {usage:.0%} (nf_conntrack_max)"
        return "нет ответа"
    if isinstance(e, ConnectionRefusedError):
        return "порт закрыт"
    code = getattr(e, "errno", None)
    if code == errno.EADDRNOTAVAIL:
        return "на релее кончились исходящие порты"
    if code in (errno.EMFILE, errno.ENFILE):
        return "на релее кончились файловые дескрипторы"
    return str(e) or type(e).__name__


class NodeMetrics:
    def __init__(self, node_id: int, domain: str, total_rx: int = 0, total_tx: int = 0):
        self.node_id = node_id
        self.domain = domain.lower()
        self.status = "unknown"  # online, offline, disabled
        self.ping_ms: Optional[float] = None
        self.ping_error: str = ""
        self.fails: int = 0  # failed checks in a row
        self.recent_checks: deque = deque(maxlen=30)
        self.rx_speed: float = 0.0  # bytes/sec
        self.tx_speed: float = 0.0  # bytes/sec
        self.peak_rx: float = 0.0   # peak bytes/sec
        self.peak_tx: float = 0.0   # peak bytes/sec
        self.total_rx: int = total_rx
        self.total_tx: int = total_tx
        self.total_sessions: int = 0
        self.total_session_seconds: float = 0.0
        self.history: deque = deque(maxlen=HISTORY_POINTS)
        self.recent_sessions: deque = deque(maxlen=50)
        self.error_sessions: int = 0
        self.checks_total: int = 0
        self.checks_online: int = 0
        self.last_session_at: Optional[float] = None
        # client ip -> [sessions, bytes]; capped so a scan can't eat RAM
        self.clients: Dict[str, List[int]] = {}
        self.delta_rx_since_last_db_save: int = 0
        self.delta_tx_since_last_db_save: int = 0
        self.offline_since: Optional[float] = None  # first failed check of the current outage
        self.alerted_down: bool = False
        self.reset_day()

    def reset_day(self):
        """Counters for the daily Telegram report, cleared after each report."""
        self.day_rx = self.day_tx = 0
        self.day_sessions = self.day_errors = 0
        self.day_clients: Dict[str, int] = {}
        self.day_checks = self.day_checks_online = 0
        self.day_ping_sum, self.day_ping_count = 0.0, 0
        self.day_peak = 0.0
        self.day_incidents = 0
        self.day_downtime = 0.0

class SystemMonitor:
    def __init__(self):
        self.metrics: Dict[int, NodeMetrics] = {}
        self.domain_to_id: Dict[str, int] = {}
        self.dns_cache: Dict[str, Tuple[str, float]] = {}  # host -> (ip, refresh after)
        self.log_file_offset: int = 0
        self.log_inode: Optional[int] = None
        self.is_running: bool = False
        self.task: Optional[asyncio.Task] = None
        self.last_tick_time: float = time.time()
        self.last_db_sync_time: float = time.time()
        self.day_started: float = time.time()

    def reset_day(self):
        self.day_started = time.time()
        for m in self.metrics.values():
            m.reset_day()

    async def init_metrics(self):
        nodes = await get_all_nodes()
        self.domain_to_id.clear()
        for node in nodes:
            nid = node["id"]
            dom = node["domain"].lower()
            self.domain_to_id[dom] = nid
            if nid not in self.metrics:
                self.metrics[nid] = NodeMetrics(
                    node_id=nid,
                    domain=dom,
                    total_rx=node.get("total_rx_bytes", 0),
                    total_tx=node.get("total_tx_bytes", 0)
                )
            else:
                self.metrics[nid].domain = dom

    def sync_nodes(self, nodes: List[Dict[str, Any]]):
        current_ids = {node["id"] for node in nodes}
        self.domain_to_id.clear()

        # Remove deleted nodes
        for nid in list(self.metrics.keys()):
            if nid not in current_ids:
                del self.metrics[nid]

        # Add or update nodes
        for node in nodes:
            nid = node["id"]
            dom = node["domain"].lower()
            self.domain_to_id[dom] = nid
            if nid not in self.metrics:
                self.metrics[nid] = NodeMetrics(
                    node_id=nid,
                    domain=dom,
                    total_rx=node.get("total_rx_bytes", 0),
                    total_tx=node.get("total_tx_bytes", 0)
                )

    async def _resolve(self, host: str) -> str:
        """Cached, and the last known IP survives a DNS failure: nginx keeps using it too."""
        ip, refresh_at = self.dns_cache.get(host, ("", 0.0))
        if ip and time.monotonic() < refresh_at:
            return ip
        ttl = DNS_TTL
        try:
            infos = await asyncio.wait_for(
                asyncio.get_running_loop().getaddrinfo(host, None, type=socket.SOCK_STREAM), 3)
            ip = min(infos, key=lambda i: i[0] != socket.AF_INET)[4][0]
        except (OSError, asyncio.TimeoutError) as e:
            if not ip:
                raise socket.gaierror(str(e)) from e
            ttl = DNS_RETRY
        self.dns_cache[host] = (ip, time.monotonic() + ttl)
        return ip

    async def check_node_reachability(self, host: str, port: int, timeout: float = PING_TIMEOUT) -> Tuple[bool, Optional[float], str]:
        try:
            ip = await self._resolve(host.strip())
            start_t = time.perf_counter()
            reader, writer = await asyncio.wait_for(asyncio.open_connection(ip, port), timeout)
            latency_ms = (time.perf_counter() - start_t) * 1000.0
            writer.close()
            try:
                await writer.wait_closed()
            except Exception:
                pass
            return True, round(latency_ms, 1), ""
        except Exception as e:
            return False, None, ping_error(e)

    def _read_new_log_lines(self) -> List[str]:
        """
        Returns complete lines appended since last call. Survives logrotate
        (inode change / truncation) and truncates the log itself once it grows
        past LOG_MAX_BYTES, so parsing never stalls on a huge file.
        nginx opens the log with O_APPEND, so truncating in place is safe.
        """
        log_path = NGINX_LOG_PATH
        try:
            st = log_path.stat()
        except OSError:
            return []

        if st.st_ino != self.log_inode or st.st_size < self.log_file_offset:
            if self.log_inode is not None:
                logger.info("Stream log rotated, rereading from start")
            self.log_inode = st.st_ino
            self.log_file_offset = 0

        with open(log_path, "rb") as f:
            f.seek(self.log_file_offset)
            chunk = f.read(READ_CHUNK)
        end = chunk.rfind(b"\n")
        if end < 0:
            return []  # no complete line yet
        self.log_file_offset += end + 1

        # ponytail: tiny race, a line nginx appends between stat and truncate is lost; use logrotate+USR1 if that matters
        if self.log_file_offset >= LOG_MAX_BYTES and log_path.stat().st_size == self.log_file_offset:
            try:
                os.truncate(log_path, 0)
                self.log_file_offset = 0
            except OSError:
                logger.warning("Could not truncate %s", log_path)

        return chunk[:end].decode("utf-8", errors="ignore").splitlines()

    def parse_nginx_log_delta(self) -> Dict[str, Dict[str, int]]:
        """
        Format: $ssl_preread_server_name $status $bytes_sent $bytes_received $session_time $remote_addr ...
        """
        traffic_deltas: Dict[str, Dict[str, int]] = {}
        try:
            lines = self._read_new_log_lines()
        except Exception:
            logger.exception("Failed to read stream log")
            return traffic_deltas

        for line in lines:
            parts = line.split()
            if len(parts) < 4:
                continue
            sni = parts[0].lower()
            nid = self.domain_to_id.get(sni)
            if nid is None:
                continue
            try:
                # bytes_sent: nginx -> client (TX), bytes_received: client -> nginx (RX)
                bytes_sent = int(parts[2])
                bytes_recv = int(parts[3])
                session_time = float(parts[4]) if len(parts) >= 5 else 0.0
            except ValueError:
                continue
            remote_addr = parts[5] if len(parts) >= 6 else "-"
            status_code = parts[1]

            d = traffic_deltas.setdefault(sni, {"rx": 0, "tx": 0})
            d["rx"] += bytes_recv
            d["tx"] += bytes_sent

            m = self.metrics.get(nid)
            if not m:
                continue
            m.total_sessions += 1
            m.total_session_seconds += session_time
            m.last_session_at = time.time()
            m.day_sessions += 1
            if status_code != "200":
                m.error_sessions += 1
                m.day_errors += 1
            if remote_addr in m.day_clients or len(m.day_clients) < MAX_TRACKED_IPS:
                m.day_clients[remote_addr] = m.day_clients.get(remote_addr, 0) + bytes_sent + bytes_recv
            c = m.clients.get(remote_addr)
            if c is not None:
                c[0] += 1
                c[1] += bytes_sent + bytes_recv
            elif len(m.clients) < MAX_TRACKED_IPS:
                m.clients[remote_addr] = [1, bytes_sent + bytes_recv]
            m.recent_sessions.appendleft({
                "time": time.strftime("%H:%M:%S"),
                "client_ip": remote_addr,
                "status": status_code,
                "bytes_sent": bytes_sent,
                "bytes_received": bytes_recv,
                "duration": f"{session_time:.1f}s"
            })

        return traffic_deltas

    async def tick(self):
        now = time.time()
        delta_time = max(now - self.last_tick_time, 0.5)
        self.last_tick_time = now

        nodes = await get_all_nodes()
        self.sync_nodes(nodes)

        try:
            await asyncio.to_thread(sysstats.sample)
        except Exception:
            logger.exception("System stats sampling failed")

        # Parse log for traffic byte deltas
        traffic_deltas = self.parse_nginx_log_delta()

        # Check reachability concurrently
        check_tasks = []
        for node in nodes:
            if not node["enabled"]:
                check_tasks.append(asyncio.sleep(0, result=(False, None, "")))
            else:
                host = node["upstream_host"] or node["domain"]
                port = node["port"]
                known_down = self.metrics[node["id"]].status == "offline"
                check_tasks.append(self.check_node_reachability(host, port, PING_TIMEOUT_OFFLINE if known_down else PING_TIMEOUT))

        results = await asyncio.gather(*check_tasks, return_exceptions=True)

        # Update metrics for each node
        for node, res in zip(nodes, results):
            nid = node["id"]
            metric = self.metrics.get(nid)
            if not metric:
                continue

            check_ping = None
            if not node["enabled"]:
                metric.status = "disabled"
                metric.ping_ms = None
                metric.fails, metric.ping_error = 0, ""
                metric.recent_checks.clear()
                metric.offline_since, metric.alerted_down = None, False
            else:
                metric.checks_total += 1
                metric.day_checks += 1
                alive = isinstance(res, tuple) and res[0]
                metric.recent_checks.append(alive)
                if alive:
                    check_ping = res[1]
                    metric.fails, metric.ping_error = 0, ""
                    metric.checks_online += 1
                    metric.day_checks_online += 1
                    metric.status = "online"
                    metric.ping_ms = res[1]
                    metric.day_ping_sum += res[1]
                    metric.day_ping_count += 1
                    if metric.alerted_down:
                        down_for = now - metric.offline_since
                        metric.day_downtime += down_for
                        await notifier_mod.node_up(node, down_for, res[1])
                    metric.offline_since, metric.alerted_down = None, False
                else:
                    metric.fails += 1
                    metric.ping_error = res[2] if isinstance(res, tuple) else str(res)
                    # one lost packet is not an outage: it shows up as loss, the node goes offline after several in a row
                    if metric.status != "online" or metric.fails >= FAILS_TO_OFFLINE:
                        if metric.status != "offline":
                            logger.warning("Node %s is offline: %s", node["name"], metric.ping_error)
                        metric.status = "offline"
                        metric.ping_ms = None
                    if metric.offline_since is None:
                        metric.offline_since = now
                    elif not metric.alerted_down and now - metric.offline_since >= notifier_mod.DOWN_AFTER:
                        metric.alerted_down = True
                        metric.day_incidents += 1
                        await notifier_mod.node_down(node, metric.offline_since)

            # Calculate traffic rates
            domain = node["domain"].lower()
            delta = traffic_deltas.get(domain, {"rx": 0, "tx": 0})
            rx_bytes = delta["rx"]
            tx_bytes = delta["tx"]

            rx_speed = rx_bytes / delta_time
            tx_speed = tx_bytes / delta_time

            metric.rx_speed = round(rx_speed, 1)
            metric.tx_speed = round(tx_speed, 1)
            if metric.rx_speed > metric.peak_rx:
                metric.peak_rx = metric.rx_speed
            if metric.tx_speed > metric.peak_tx:
                metric.peak_tx = metric.tx_speed

            metric.total_rx += rx_bytes
            metric.total_tx += tx_bytes
            metric.day_rx += rx_bytes
            metric.day_tx += tx_bytes
            metric.day_peak = max(metric.day_peak, metric.rx_speed + metric.tx_speed)

            metric.delta_rx_since_last_db_save += rx_bytes
            metric.delta_tx_since_last_db_save += tx_bytes

            # Append to sparkline history
            metric.history.append({
                "time": int(now),
                "rx": metric.rx_speed,
                "tx": metric.tx_speed,
                "ping": check_ping
            })

        # Periodically persist cumulative bytes to SQLite (every 10 seconds)
        if now - self.last_db_sync_time >= 10.0:
            db_updates = {}
            for metric in self.metrics.values():
                if metric.delta_rx_since_last_db_save > 0 or metric.delta_tx_since_last_db_save > 0:
                    db_updates[metric.domain] = {
                        "rx": metric.delta_rx_since_last_db_save,
                        "tx": metric.delta_tx_since_last_db_save
                    }
                    metric.delta_rx_since_last_db_save = 0
                    metric.delta_tx_since_last_db_save = 0
            if db_updates:
                await update_traffic_totals(db_updates)
            self.last_db_sync_time = now

    async def _run_loop(self):
        # Start at end of file so we only count new traffic
        try:
            st = NGINX_LOG_PATH.stat()
            self.log_inode, self.log_file_offset = st.st_ino, st.st_size
        except OSError:
            pass

        while self.is_running:
            try:
                await asyncio.wait_for(self.tick(), timeout=max(MONITOR_INTERVAL * 5, 15))
            except Exception:
                logger.exception("Monitor tick failed")
            await asyncio.sleep(MONITOR_INTERVAL)

    def start(self):
        if not self.is_running:
            self.is_running = True
            self.task = asyncio.create_task(self._run_loop())

    async def stop(self):
        self.is_running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass

    def get_snapshot(self, nodes: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Returns full UI state payload including summary and per-node data.
        """
        node_snapshots = []
        total_rx_speed = 0.0
        total_tx_speed = 0.0
        online_count = 0
        disabled_count = 0

        for node in nodes:
            nid = node["id"]
            metric = self.metrics.get(nid)
            status = metric.status if metric else ("disabled" if not node["enabled"] else "unknown")
            ping_ms = metric.ping_ms if metric else None
            rx_speed = metric.rx_speed if metric else 0.0
            tx_speed = metric.tx_speed if metric else 0.0
            total_rx = metric.total_rx if metric else node.get("total_rx_bytes", 0)
            total_tx = metric.total_tx if metric else node.get("total_tx_bytes", 0)
            peak_rx = metric.peak_rx if metric else 0.0
            peak_tx = metric.peak_tx if metric else 0.0
            total_sessions = metric.total_sessions if metric else 0
            avg_session = round(metric.total_session_seconds / metric.total_sessions, 1) if metric and metric.total_sessions > 0 else 0.0
            recent_sessions = list(metric.recent_sessions) if metric else []
            history = list(metric.history) if metric else []
            pings = [p["ping"] for p in history if p.get("ping") is not None]
            top_clients = []
            if metric:
                top_clients = [
                    {"ip": ip, "sessions": v[0], "bytes": v[1]}
                    for ip, v in sorted(metric.clients.items(), key=lambda kv: kv[1][1], reverse=True)[:5]
                ]

            if status == "online":
                online_count += 1
            elif status == "disabled":
                disabled_count += 1

            total_rx_speed += rx_speed
            total_tx_speed += tx_speed

            node_snapshots.append({
                "id": nid,
                "name": node["name"],
                "domain": node["domain"],
                "upstream_host": node["upstream_host"],
                "port": node["port"],
                "country_code": node["country_code"],
                "enabled": bool(node["enabled"]),
                "status": status,
                "ping_ms": ping_ms,
                "ping_error": metric.ping_error if metric else "",
                "ping_loss": round(100 * metric.recent_checks.count(False) / len(metric.recent_checks)) if metric and metric.recent_checks else 0,
                "rx_speed": rx_speed,
                "tx_speed": tx_speed,
                "peak_rx": peak_rx,
                "peak_tx": peak_tx,
                "total_rx": total_rx,
                "total_tx": total_tx,
                "total_sessions": total_sessions,
                "avg_session_seconds": avg_session,
                "recent_sessions": recent_sessions,
                "history": history,
                "error_sessions": metric.error_sessions if metric else 0,
                "unique_clients": len(metric.clients) if metric else 0,
                "top_clients": top_clients,
                "uptime_pct": round(100.0 * metric.checks_online / metric.checks_total, 1) if metric and metric.checks_total else None,
                "ping_min": min(pings) if pings else None,
                "ping_avg": round(sum(pings) / len(pings), 1) if pings else None,
                "ping_max": max(pings) if pings else None,
                "last_session_at": metric.last_session_at if metric else None
            })

        return {
            "summary": {
                "total_nodes": len(nodes),
                "online_nodes": online_count,
                "disabled_nodes": disabled_count,
                "offline_nodes": len(nodes) - online_count - disabled_count,
                "total_rx_speed": round(total_rx_speed, 1),
                "total_tx_speed": round(total_tx_speed, 1),
            },
            "nodes": node_snapshots
        }

monitor = SystemMonitor()
