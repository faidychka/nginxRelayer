"""Host resource telemetry (btop-style) sampled by the monitor loop."""
import os
import platform
import socket
import time
from collections import deque
from typing import Any, Dict, Optional

import psutil

HISTORY_POINTS = 180  # 6 min at the default 2s interval
_SKIP_NIC_PREFIXES = ("lo", "docker", "veth", "br-", "virbr")


def _cpu_model() -> str:
    try:
        with open("/proc/cpuinfo", encoding="utf-8") as f:
            for line in f:
                if line.lower().startswith("model name"):
                    return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def _tcp_established() -> int:
    # /proc/net/tcp is much cheaper than psutil.net_connections() on a busy relay
    total = 0
    for path in ("/proc/net/tcp", "/proc/net/tcp6"):
        try:
            with open(path, encoding="ascii") as f:
                next(f, None)
                total += sum(1 for line in f if line.split()[3] == "01")
        except (OSError, IndexError):
            pass
    return total


def _cpu_temp() -> Optional[float]:
    try:
        temps = psutil.sensors_temperatures()
    except (AttributeError, OSError):
        return None
    for key in ("coretemp", "k10temp", "cpu_thermal", "zenpower", "acpitz"):
        if temps.get(key):
            return round(max(t.current for t in temps[key]), 1)
    return None


def _net_totals():
    rx = tx = 0
    for name, c in psutil.net_io_counters(pernic=True).items():
        if not name.startswith(_SKIP_NIC_PREFIXES):
            rx += c.bytes_recv
            tx += c.bytes_sent
    return rx, tx


class SysStats:
    def __init__(self):
        self.history: deque = deque(maxlen=HISTORY_POINTS)
        self.current: Dict[str, Any] = {}
        self._prev: Optional[tuple] = None
        psutil.cpu_percent(percpu=True)  # prime the counters
        self.info = {
            "hostname": socket.gethostname(),
            "kernel": platform.release(),
            "arch": platform.machine(),
            "cpu_model": _cpu_model(),
            "cpu_cores": psutil.cpu_count(logical=False) or 0,
            "cpu_threads": psutil.cpu_count() or 0,
            "mem_total": psutil.virtual_memory().total,
            "boot_time": psutil.boot_time(),
        }

    def sample(self) -> None:
        now = time.time()
        net_rx, net_tx = _net_totals()
        disk = psutil.disk_io_counters()
        disk_r = disk.read_bytes if disk else 0
        disk_w = disk.write_bytes if disk else 0

        rates = {"net_rx": 0.0, "net_tx": 0.0, "disk_r": 0.0, "disk_w": 0.0}
        if self._prev:
            dt = max(now - self._prev[0], 0.1)
            # max(0, ...) guards against counter resets / NIC changes
            for i, key in enumerate(rates, start=1):
                cur = (net_rx, net_tx, disk_r, disk_w)[i - 1]
                rates[key] = round(max(cur - self._prev[i], 0) / dt, 1)
        self._prev = (now, net_rx, net_tx, disk_r, disk_w)

        per_cpu = psutil.cpu_percent(percpu=True)
        cpu = round(sum(per_cpu) / len(per_cpu), 1) if per_cpu else 0.0
        vm = psutil.virtual_memory()
        sw = psutil.swap_memory()
        du = psutil.disk_usage("/")
        load = os.getloadavg() if hasattr(os, "getloadavg") else (0.0, 0.0, 0.0)
        threads = self.info["cpu_threads"] or 1

        procs = []
        for p in psutil.process_iter(["pid", "name", "cpu_percent", "memory_info", "num_threads"]):
            i = p.info
            if i["pid"] == 0:  # Windows "System Idle Process"
                continue
            procs.append({
                "pid": i["pid"],
                "name": i["name"] or "?",
                "cpu": round((i["cpu_percent"] or 0.0) / threads, 1),
                "mem": i["memory_info"].rss if i["memory_info"] else 0,
                "threads": i["num_threads"] or 0,
            })
        procs.sort(key=lambda x: (x["cpu"], x["mem"]), reverse=True)

        self.current = {
            "cpu": cpu,
            "per_cpu": per_cpu,
            "load": [round(x, 2) for x in load],
            "mem_used": vm.total - vm.available,
            "mem_total": vm.total,
            "mem_percent": vm.percent,
            "mem_cached": getattr(vm, "cached", 0) + getattr(vm, "buffers", 0),
            "swap_used": sw.used,
            "swap_total": sw.total,
            "swap_percent": sw.percent,
            "disk_used": du.used,
            "disk_total": du.total,
            "disk_percent": du.percent,
            "temp": _cpu_temp(),
            "uptime": int(now - self.info["boot_time"]),
            "processes": len(procs),
            "tcp_established": _tcp_established(),
            "top_processes": procs[:8],
            **rates,
        }
        self.history.append({
            "time": int(now),
            "cpu": cpu,
            "mem": vm.percent,
            "swap": sw.percent,
            **rates,
        })

    def snapshot(self) -> Dict[str, Any]:
        return {"info": self.info, "current": self.current, "history": list(self.history)}


sysstats = SysStats()


if __name__ == "__main__":
    s = SysStats()
    s.sample()
    time.sleep(0.5)
    s.sample()
    snap = s.snapshot()
    assert len(snap["history"]) == 2
    assert 0 <= snap["current"]["cpu"] <= 100
    assert snap["current"]["net_rx"] >= 0 and snap["current"]["disk_w"] >= 0
    assert snap["current"]["top_processes"]
    print("ok", snap["current"]["cpu"], snap["current"]["mem_percent"])
