"""
Telegram channel log: node down/up alerts, panel events and a daily traffic report.

Messages are built once as Rich Message blocks (Bot API 10.2+, sendRichMessage).
If Telegram rejects them, the same blocks are rendered to classic HTML for sendMessage.
"""
import asyncio
import html
import logging
import time
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

import httpx

from app.database import get_setting, set_setting

logger = logging.getLogger("nginx_relay.notifier")

DOWN_AFTER = 30.0  # seconds a node must fail checks before we call it down (short blips are not news)
API = "https://api.telegram.org/bot{token}/{method}"


# ---------- settings ----------

async def get_log_config() -> Dict[str, Any]:
    return {
        "log_chat_id": (await get_setting("tg_log_chat_id", "")).strip(),
        "notify_nodes": (await get_setting("tg_notify_nodes", "1")) == "1",
        "notify_panel": (await get_setting("tg_notify_panel", "1")) == "1",
        "daily_report": (await get_setting("tg_daily_report", "1")) == "1",
        "report_time": await get_setting("tg_report_time", "09:00") or "09:00",
        "timezone": await get_setting("tg_timezone", "Europe/Moscow") or "Europe/Moscow",
    }


async def save_log_config(log_chat_id: str, notify_nodes: bool, notify_panel: bool,
                          daily_report: bool, report_time: str, timezone: str):
    ZoneInfo(timezone)  # raises on an unknown zone
    datetime.strptime(report_time, "%H:%M")
    await set_setting("tg_log_chat_id", log_chat_id.strip())
    await set_setting("tg_notify_nodes", "1" if notify_nodes else "0")
    await set_setting("tg_notify_panel", "1" if notify_panel else "0")
    await set_setting("tg_daily_report", "1" if daily_report else "0")
    await set_setting("tg_report_time", report_time)
    await set_setting("tg_timezone", timezone)


async def _target() -> Optional[Dict[str, Any]]:
    token = (await get_setting("tg_bot_token", "")).strip()
    log_chat = (await get_setting("tg_log_chat_id", "")).strip()
    chat = log_chat or (await get_setting("tg_chat_id", "")).strip()
    if not token or not chat:
        return None
    target: Dict[str, Any] = {"token": token, "chat_id": chat}
    topic = (await get_setting("tg_topic_id", "")).strip()
    if topic and not log_chat:  # the topic belongs to the backup chat
        target["message_thread_id"] = int(topic) if topic.lstrip("-").isdigit() else topic
    return target


# ---------- formatting helpers ----------

def fmt_bytes(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(n) < 1024 or unit == "TB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"


def fmt_duration(sec: float) -> str:
    sec = int(sec)
    h, rem = divmod(sec, 3600)
    m, s = divmod(rem, 60)
    if h:
        return f"{h} ч {m} мин"
    if m:
        return f"{m} мин {s} с"
    return f"{s} с"


def flag(cc: str) -> str:
    cc = (cc or "").strip().upper()
    if len(cc) == 2 and cc.isalpha():
        return "".join(chr(0x1F1E6 + ord(c) - 65) for c in cc)
    return "🌐"


def mask_ip(ip: str) -> str:
    if "." in ip:
        a = ip.split(".")
        return f"{a[0]}.{a[1]}.x.x" if len(a) == 4 else ip
    if ":" in ip:
        return ":".join(ip.split(":")[:2]) + ":…"
    return ip


def b(text: str) -> Dict[str, str]:
    return {"type": "bold", "text": text}


def code(text: str) -> Dict[str, str]:
    return {"type": "code", "text": text}


def when(ts: float, text: str, fmt: str = "r") -> Dict[str, Any]:
    """Telegram renders it in the reader's own timezone; r = relative ("5 minutes ago")."""
    return {"type": "date_time", "text": text, "unix_time": int(ts), "date_time_format": fmt}


def p(*parts) -> Dict[str, Any]:
    return {"type": "paragraph", "text": list(parts) if len(parts) > 1 else parts[0]}


def h(text, size: int = 2) -> Dict[str, Any]:
    return {"type": "heading", "text": text, "size": size}


# ---------- blocks -> classic HTML (fallback for sendMessage) ----------

def _rt_html(rt) -> str:
    if isinstance(rt, str):
        return html.escape(rt)
    if isinstance(rt, list):
        return "".join(_rt_html(x) for x in rt)
    t = html.escape(rt.get("text", ""))
    kind = rt.get("type")
    if kind == "bold":
        return f"<b>{t}</b>"
    if kind == "code":
        return f"<code>{t}</code>"
    if kind == "date_time":
        return f'<tg-time unix="{rt["unix_time"]}" format="{rt.get("date_time_format", "")}">{t}</tg-time>'
    return t


def _rt_plain(rt) -> str:
    if isinstance(rt, str):
        return rt
    if isinstance(rt, list):
        return "".join(_rt_plain(x) for x in rt)
    return rt.get("text", "")


def blocks_to_html(blocks: List[Dict[str, Any]]) -> str:
    out: List[str] = []
    for blk in blocks:
        kind = blk["type"]
        if kind == "heading":
            out.append(f"<b>{_rt_html(blk['text'])}</b>")
        elif kind == "paragraph":
            out.append(_rt_html(blk["text"]))
        elif kind == "divider":
            out.append("")
        elif kind == "list":
            out.append("\n".join("• " + " ".join(_rt_html(x["text"]) for x in it["blocks"]) for it in blk["items"]))
        elif kind == "table":
            rows = [[_rt_plain(c.get("text", "")) for c in row] for row in blk["cells"]]
            widths = [max(len(r[i]) for r in rows) for i in range(len(rows[0]))]
            lines = ["  ".join(c.ljust(widths[i]) for i, c in enumerate(r)).rstrip() for r in rows]
            out.append("<pre>" + html.escape("\n".join(lines)) + "</pre>")
        elif kind in ("blockquote", "expandable_blockquote"):
            inner = blocks_to_html(blk["blocks"])
            tag = "<blockquote expandable>" if kind == "expandable_blockquote" else "<blockquote>"
            out.append(f"{tag}{inner}</blockquote>")
    return "\n\n".join(x for x in out if x is not None).replace("\n\n\n", "\n\n")


# ---------- sending ----------

class Notifier:
    def __init__(self):
        self.queue: asyncio.Queue = asyncio.Queue(maxsize=200)
        self.tasks: List[asyncio.Task] = []

    def post(self, blocks: List[Dict[str, Any]]):
        """Fire and forget: the monitor loop must never wait on Telegram."""
        try:
            self.queue.put_nowait(blocks)
        except asyncio.QueueFull:
            logger.warning("Telegram queue full, message dropped")

    async def send_now(self, blocks: List[Dict[str, Any]]) -> None:
        target = await _target()
        if not target:
            raise ValueError("Укажите токен бота и Chat ID в настройках Telegram")
        await self._deliver(target, blocks)

    async def _deliver(self, target: Dict[str, Any], blocks: List[Dict[str, Any]]):
        base = {k: v for k, v in target.items() if k != "token"}
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(API.format(token=target["token"], method="sendRichMessage"),
                                  json={**base, "rich_message": {"blocks": blocks}})
            data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
            if data.get("ok"):
                return
            if r.status_code == 429:
                raise RuntimeError(f"rate limited: {data.get('description')}")
            logger.info("sendRichMessage refused (%s), sending as HTML", data.get("description"))
            r = await client.post(API.format(token=target["token"], method="sendMessage"),
                                  json={**base, "text": blocks_to_html(blocks), "parse_mode": "HTML",
                                        "link_preview_options": {"is_disabled": True}})
            data = r.json()
            if not data.get("ok"):
                raise ValueError(f"Telegram: {data.get('description', r.text)}")

    async def _worker(self):
        while True:
            blocks = await self.queue.get()
            target = await _target()
            if not target:
                continue
            for attempt in range(4):
                try:
                    await self._deliver(target, blocks)
                    break
                except ValueError as e:  # Telegram said no: retrying will not help
                    logger.warning("Telegram log message rejected: %s", e)
                    break
                except Exception as e:
                    logger.warning("Telegram send failed (%s), retry %d", e, attempt + 1)
                    await asyncio.sleep(5 * (attempt + 1))
            await asyncio.sleep(1.1)  # stay under the per-chat limit

    async def _report_loop(self, monitor):
        while True:
            await asyncio.sleep(30)
            try:
                cfg = await get_log_config()
                if not cfg["daily_report"]:
                    continue
                now = datetime.now(ZoneInfo(cfg["timezone"]))
                today = now.strftime("%Y-%m-%d")
                last = await get_setting("tg_last_report", "")
                if now.strftime("%H:%M") < cfg["report_time"] or last == today:
                    continue
                if not last:  # first run after setup: start counting from now, report tomorrow
                    await set_setting("tg_last_report", today)
                    continue
                if await _target():
                    self.post(await build_daily_report(monitor))
                    monitor.reset_day()
                await set_setting("tg_last_report", today)
            except Exception:
                logger.exception("Daily report failed")

    def start(self, monitor):
        self.tasks = [asyncio.create_task(self._worker()), asyncio.create_task(self._report_loop(monitor))]

    async def stop(self):
        for t in self.tasks:
            t.cancel()


notifier = Notifier()


# ---------- events ----------

async def _enabled(key: str) -> bool:
    return (await get_setting(key, "1")) == "1"


async def node_down(node: Dict[str, Any], since: float):
    if not await _enabled("tg_notify_nodes"):
        return
    notifier.post([
        h(f"🔴 {node['name']} не отвечает", 3),
        p(flag(node["country_code"]), " ", code(f"{node['upstream_host'] or node['domain']}:{node['port']}")),
        p("TCP-проверка падает с ", when(since, datetime.fromtimestamp(since).strftime("%H:%M:%S"), "T"),
          ". Клиенты этой ноды сейчас не подключаются."),
    ])


async def node_up(node: Dict[str, Any], down_for: float, ping: Optional[float]):
    if not await _enabled("tg_notify_nodes"):
        return
    notifier.post([
        h(f"🟢 {node['name']} снова в сети", 3),
        p(b("Простой: "), fmt_duration(down_for), "   ", b("Пинг: "), f"{ping:.0f} ms" if ping is not None else "—"),
    ])


async def panel_event(title: str, text: str, ok: bool = True):
    if not await _enabled("tg_notify_panel"):
        return
    notifier.post([h(("✅ " if ok else "⚠️ ") + title, 3), p(text)])


# ---------- daily report ----------

async def build_daily_report(monitor, period_start: Optional[float] = None) -> List[Dict[str, Any]]:
    from app.database import get_all_nodes
    nodes = await get_all_nodes()
    start = period_start or monitor.day_started
    now = time.time()
    rows = []
    for n in nodes:
        m = monitor.metrics.get(n["id"])
        if not m:
            continue
        pings = m.day_ping_count
        rows.append({
            "node": n, "m": m,
            "traffic": m.day_rx + m.day_tx,
            "uptime": 100.0 * m.day_checks_online / m.day_checks if m.day_checks else None,
            "ping": m.day_ping_sum / pings if pings else None,
        })

    total_rx = sum(r["m"].day_rx for r in rows)
    total_tx = sum(r["m"].day_tx for r in rows)
    sessions = sum(r["m"].day_sessions for r in rows)
    errors = sum(r["m"].day_errors for r in rows)
    clients: Dict[str, int] = {}
    for r in rows:
        for ip, v in r["m"].day_clients.items():
            clients[ip] = clients.get(ip, 0) + v
    incidents = sum(r["m"].day_incidents for r in rows)
    downtime = sum(r["m"].day_downtime for r in rows)
    checked = [r for r in rows if r["uptime"] is not None]
    avg_uptime = sum(r["uptime"] for r in checked) / len(checked) if checked else None

    blocks: List[Dict[str, Any]] = [
        h("📊 Отчёт релея за сутки", 2),
        p(when(start, "с " + datetime.fromtimestamp(start).strftime("%d.%m %H:%M"), "dT"),
          " — ", when(now, datetime.fromtimestamp(now).strftime("%d.%m %H:%M"), "dT")),
        {"type": "table", "is_bordered": True, "is_compact": True, "cells": [
            [{"text": b("Трафик"), "is_header": True}, {"text": fmt_bytes(total_rx + total_tx), "align": "right"}],
            [{"text": "↓ приём"}, {"text": fmt_bytes(total_rx), "align": "right"}],
            [{"text": "↑ отдача"}, {"text": fmt_bytes(total_tx), "align": "right"}],
            [{"text": "Сессий"}, {"text": f"{sessions:,}".replace(",", " "), "align": "right"}],
            [{"text": "Уникальных IP"}, {"text": str(len(clients)), "align": "right"}],
            [{"text": "Доступность"}, {"text": f"{avg_uptime:.2f}%" if avg_uptime is not None else "—", "align": "right"}],
        ]},
    ]

    leaders = []
    active = [r for r in rows if r["traffic"] > 0]
    if active:
        top = max(active, key=lambda r: r["traffic"])
        share = 100.0 * top["traffic"] / (total_rx + total_tx) if total_rx + total_tx else 0
        leaders.append([b("🥇 Трафик: "), f"{flag(top['node']['country_code'])} {top['node']['name']} — {fmt_bytes(top['traffic'])} ({share:.0f}%)"])
        busiest = max(active, key=lambda r: r["m"].day_sessions)
        leaders.append([b("👥 Сессии: "), f"{flag(busiest['node']['country_code'])} {busiest['node']['name']} — {busiest['m'].day_sessions}"])
    pinged = [r for r in rows if r["ping"] is not None]
    if pinged:
        fast = min(pinged, key=lambda r: r["ping"])
        leaders.append([b("⚡ Пинг: "), f"{flag(fast['node']['country_code'])} {fast['node']['name']} — {fast['ping']:.0f} ms"])
    peak = max(rows, key=lambda r: r["m"].day_peak, default=None)
    if peak and peak["m"].day_peak > 0:
        leaders.append([b("📈 Пик: "), f"{peak['node']['name']} — {fmt_bytes(peak['m'].day_peak)}/s"])
    if leaders:
        blocks += [h("Лидеры", 3), {"type": "list", "items": [{"blocks": [p(*x)]} for x in leaders]}]

    if rows:
        cells = [[{"text": b(t), "is_header": True, "align": a} for t, a in
                  (("Нода", "left"), ("Трафик", "right"), ("Сессии", "right"), ("Аптайм", "right"), ("Пинг", "right"))]]
        for r in sorted(rows, key=lambda r: r["traffic"], reverse=True):
            n, m = r["node"], r["m"]
            state = "⏸" if not n["enabled"] else ("🟢" if m.status == "online" else "🔴")
            cells.append([
                {"text": f"{state} {flag(n['country_code'])} {n['name']}"},
                {"text": fmt_bytes(r["traffic"]), "align": "right"},
                {"text": str(m.day_sessions), "align": "right"},
                {"text": f"{r['uptime']:.1f}%" if r["uptime"] is not None else "—", "align": "right"},
                {"text": f"{r['ping']:.0f} ms" if r["ping"] is not None else "—", "align": "right"},
            ])
        blocks += [h("Ноды", 3), {"type": "table", "is_striped": True, "is_compact": True, "cells": cells}]

    details = [p(b("Инцидентов: "), str(incidents), "   ", b("Простой суммарно: "), fmt_duration(downtime) if downtime else "0"),
               p(b("Сессий с ошибкой: "), str(errors))]
    top_clients = sorted(clients.items(), key=lambda kv: kv[1], reverse=True)[:5]
    if top_clients:
        details.append(p(b("Самые активные клиенты")))
        details.append({"type": "list", "items": [{"blocks": [p(code(mask_ip(ip)), f" — {fmt_bytes(v)}")]} for ip, v in top_clients]})
    blocks += [{"type": "divider"}, {"type": "expandable_blockquote", "blocks": details}]
    return blocks
