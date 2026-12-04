import os
import re
import asyncio
import logging
import json
import time
import zipfile
import tempfile
import aiosqlite
import httpx
from pathlib import Path
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.config import BASE_DIR, DB_PATH, NGINX_CONF_PATH, SSL_DIR, PANEL_CERT_PATH, PANEL_KEY_PATH
from app.database import get_setting, set_setting, get_all_nodes, get_panel_settings
from app.nginx_manager import apply_nginx_config

BACKUPS_DIR = BASE_DIR / "data" / "backups"
BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
AUTO_PREFIX = "relay_backup_auto_"
AUTO_INTERVALS = (1, 3, 6, 12, 24, 48, 72, 168)
logger = logging.getLogger("nginx_relay")

def _format_size(size_bytes: int) -> str:
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    else:
        return f"{size_bytes / (1024 * 1024):.2f} MB"

def _safe_filename(name: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_\-\.]", "_", name)

async def get_telegram_config() -> Dict[str, Any]:
    bot_token = await get_setting("tg_bot_token", "")
    chat_id = await get_setting("tg_chat_id", "")
    topic_id = await get_setting("tg_topic_id", "")
    auto_backup = (await get_setting("tg_auto_backup", "0")) == "1"

    return {
        "bot_token": bot_token.strip(),
        "chat_id": chat_id.strip(),
        "topic_id": topic_id.strip() if topic_id else "",
        "auto_backup": auto_backup
    }

async def save_telegram_config(bot_token: str, chat_id: str, topic_id: str = "", auto_backup: bool = False):
    await set_setting("tg_bot_token", bot_token.strip())
    await set_setting("tg_chat_id", chat_id.strip())
    await set_setting("tg_topic_id", topic_id.strip())
    await set_setting("tg_auto_backup", "1" if auto_backup else "0")

async def test_telegram_connection(bot_token: str, chat_id: str, topic_id: str = "") -> Dict[str, Any]:
    token = bot_token.strip()
    cid = chat_id.strip()
    tid = topic_id.strip()

    if not token or not cid:
        raise ValueError("Токен бота и Chat ID обязательны для проверки")

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload: Dict[str, Any] = {
        "chat_id": cid,
        "text": (
            "🚀 <b>Nginx Relayer — Проверка связи</b>\n\n"
            "✅ Бот успешно подключен к веб-панели!\n"
            f"📅 Время проверки: <code>{datetime.now().strftime('%d.%m.%Y %H:%M:%S')}</code>\n\n"
            "Резервные копии и уведомления будут доставляться в этот чат."
        ),
        "parse_mode": "HTML"
    }

    if tid:
        try:
            payload["message_thread_id"] = int(tid)
        except ValueError:
            payload["message_thread_id"] = tid

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(url, json=payload)
        data = resp.json()
        if not resp.is_success or not data.get("ok"):
            err_desc = data.get("description", resp.text)
            raise ValueError(f"Ошибка Telegram API: {err_desc}")

    return {"success": True, "message": "Тестовое сообщение успешно отправлено в Telegram"}

async def create_backup(note: str = "", send_tg: bool = False, auto: bool = False) -> Dict[str, Any]:
    now_dt = datetime.now()
    timestamp_str = now_dt.strftime("%Y-%m-%d_%H-%M-%S")
    backup_filename = f"{AUTO_PREFIX if auto else 'relay_backup_'}{timestamp_str}.zip"
    backup_path = BACKUPS_DIR / backup_filename

    nodes = await get_all_nodes()
    panel_info = await get_panel_settings()
    active_count = sum(1 for n in nodes if n.get("enabled"))

    manifest = {
        "version": "1.0",
        "app": "Nginx SNI Stream Relayer",
        "created_at": now_dt.isoformat(),
        "created_at_formatted": now_dt.strftime("%d.%m.%Y %H:%M:%S"),
        "filename": backup_filename,
        "note": note.strip(),
        "nodes_count": len(nodes),
        "active_nodes_count": active_count,
        "panel_domain": panel_info.get("domain", ""),
        "panel_enabled": panel_info.get("enabled", False),
    }

    with zipfile.ZipFile(backup_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        # 1. Manifest
        zipf.writestr("manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False))

        # 2. Database (relay.db)
        if DB_PATH.exists():
            zipf.write(DB_PATH, arcname="relay.db")

        # 3. Nginx conf
        if NGINX_CONF_PATH.exists():
            try:
                zipf.write(NGINX_CONF_PATH, arcname="nginx.conf")
            except Exception:
                pass

        # 4. SSL certs if present
        if PANEL_CERT_PATH.exists():
            zipf.write(PANEL_CERT_PATH, arcname="ssl/panel.crt")
        if PANEL_KEY_PATH.exists():
            zipf.write(PANEL_KEY_PATH, arcname="ssl/panel.key")

    file_size = backup_path.stat().st_size
    manifest["file_size"] = file_size
    manifest["file_size_formatted"] = _format_size(file_size)

    # Check if we should send to Telegram
    tg_result = None
    tg_config = await get_telegram_config()
    should_send = send_tg or tg_config.get("auto_backup", False)

    if should_send and tg_config.get("bot_token") and tg_config.get("chat_id"):
        try:
            tg_result = await send_backup_to_telegram(backup_filename)
        except Exception as e:
            tg_result = {"success": False, "error": str(e)}

    return {
        "filename": backup_filename,
        "created_at": manifest["created_at_formatted"],
        "nodes_count": len(nodes),
        "active_nodes_count": active_count,
        "size_bytes": file_size,
        "size_formatted": manifest["file_size_formatted"],
        "panel_domain": manifest["panel_domain"],
        "telegram_sent": bool(tg_result and tg_result.get("success")),
        "telegram_error": tg_result.get("error") if tg_result and not tg_result.get("success") else None
    }

def list_backups() -> List[Dict[str, Any]]:
    results = []
    if not BACKUPS_DIR.exists():
        return results

    for file_path in sorted(BACKUPS_DIR.glob("*.zip"), key=lambda p: p.stat().st_mtime, reverse=True):
        stat = file_path.stat()
        meta = {
            "filename": file_path.name,
            "created_at": datetime.fromtimestamp(stat.st_mtime).strftime("%d.%m.%Y %H:%M:%S"),
            "size_bytes": stat.st_size,
            "size_formatted": _format_size(stat.st_size),
            "nodes_count": "-",
            "active_nodes_count": "-",
            "panel_domain": "-",
            "note": ""
        }

        # Try to read manifest from zip
        try:
            with zipfile.ZipFile(file_path, "r") as z:
                if "manifest.json" in z.namelist():
                    data = json.loads(z.read("manifest.json").decode("utf-8"))
                    meta["nodes_count"] = data.get("nodes_count", meta["nodes_count"])
                    meta["active_nodes_count"] = data.get("active_nodes_count", meta["active_nodes_count"])
                    meta["panel_domain"] = data.get("panel_domain", meta["panel_domain"])
                    meta["note"] = data.get("note", "")
                    if "created_at_formatted" in data:
                        meta["created_at"] = data["created_at_formatted"]
        except Exception:
            pass

        results.append(meta)

    return results

def get_backup_file_path(filename: str) -> Optional[Path]:
    clean_name = _safe_filename(filename)
    path = BACKUPS_DIR / clean_name
    if path.exists() and path.is_file():
        return path
    return None

def delete_backup_file(filename: str) -> bool:
    path = get_backup_file_path(filename)
    if path and path.exists():
        path.unlink()
        return True
    return False

async def restore_backup(filename_or_path: Path) -> Dict[str, Any]:
    if not filename_or_path.exists():
        raise FileNotFoundError(f"Файл бекапа не найден: {filename_or_path.name}")

    # Verify it is a valid zip containing relay.db
    with zipfile.ZipFile(filename_or_path, "r") as z:
        names = z.namelist()
        if "relay.db" not in names:
            raise ValueError("Некорректный архив бекапа: отсутствует relay.db")

        # 1. Create a safety backup of current db
        if DB_PATH.exists():
            safety_bak = DB_PATH.with_suffix(".db.pre_restore.bak")
            try:
                import shutil
                shutil.copy2(DB_PATH, safety_bak)
            except Exception:
                pass

        # 2. Extract relay.db
        with tempfile.TemporaryDirectory() as tmpdir:
            z.extractall(tmpdir)
            tmp_dir_path = Path(tmpdir)

            restored_db = tmp_dir_path / "relay.db"
            if restored_db.exists():
                import shutil
                shutil.copy2(restored_db, DB_PATH)

            # Extract SSL certs if present
            restored_cert = tmp_dir_path / "ssl" / "panel.crt"
            restored_key = tmp_dir_path / "ssl" / "panel.key"
            if restored_cert.exists():
                PANEL_CERT_PATH.parent.mkdir(parents=True, exist_ok=True)
                import shutil
                shutil.copy2(restored_cert, PANEL_CERT_PATH)
            if restored_key.exists():
                PANEL_KEY_PATH.parent.mkdir(parents=True, exist_ok=True)
                import shutil
                shutil.copy2(restored_key, PANEL_KEY_PATH)

    # 3. Synchronize Nginx config from newly restored database
    nginx_success, nginx_msg = await apply_nginx_config()

    return {
        "success": True,
        "message": f"Конфигурация успешно восстановлена из бекапа. {nginx_msg}"
    }

async def send_backup_to_telegram(filename: str) -> Dict[str, Any]:
    file_path = get_backup_file_path(filename)
    if not file_path:
        raise FileNotFoundError(f"Файл бекапа не найден: {filename}")

    tg_config = await get_telegram_config()
    token = tg_config.get("bot_token")
    cid = tg_config.get("chat_id")
    tid = tg_config.get("topic_id")

    if not token or not cid:
        raise ValueError("Токен Telegram бота и Chat ID не настроены")

    # Read manifest for pretty caption
    nodes_count = "-"
    active_count = "-"
    panel_dom = "-"
    created_at = datetime.fromtimestamp(file_path.stat().st_mtime).strftime("%d.%m.%Y %H:%M:%S")

    try:
        with zipfile.ZipFile(file_path, "r") as z:
            if "manifest.json" in z.namelist():
                mdata = json.loads(z.read("manifest.json").decode("utf-8"))
                nodes_count = mdata.get("nodes_count", "-")
                active_count = mdata.get("active_nodes_count", "-")
                panel_dom = mdata.get("panel_domain", "-")
                if "created_at_formatted" in mdata:
                    created_at = mdata["created_at_formatted"]
    except Exception:
        pass

    caption = (
        "📦 <b>Резервная копия Nginx Relayer</b>\n\n"
        f"📁 Файл: <code>{file_path.name}</code>\n"
        f"📅 Дата: <code>{created_at}</code>\n"
        f"🖥️ Серверов: <b>{nodes_count}</b> (активных: <b>{active_count}</b>)\n"
        f"🌐 Домен панели: <code>{panel_dom}</code>\n"
        f"💾 Размер: <b>{_format_size(file_path.stat().st_size)}</b>\n\n"
        "<i>Сгенерировано автоматически Nginx Relayer</i>"
    )

    url = f"https://api.telegram.org/bot{token}/sendDocument"

    data_payload: Dict[str, Any] = {
        "chat_id": cid,
        "caption": caption,
        "parse_mode": "HTML"
    }

    if tid:
        try:
            data_payload["message_thread_id"] = int(tid)
        except ValueError:
            data_payload["message_thread_id"] = tid

    file_bytes = file_path.read_bytes()

    async with httpx.AsyncClient(timeout=30.0) as client:
        files = {
            "document": (file_path.name, file_bytes, "application/zip")
        }
        resp = await client.post(url, data=data_payload, files=files)
        res_json = resp.json()

        if not resp.is_success or not res_json.get("ok"):
            err_desc = res_json.get("description", resp.text)
            raise ValueError(f"Ошибка Telegram API: {err_desc}")

    return {"success": True, "message": "Бекап успешно отправлен в Telegram"}


# ---------- scheduled backups ----------

async def get_backup_schedule() -> Dict[str, Any]:
    tz_name = await get_setting("tg_timezone", "Europe/Moscow") or "Europe/Moscow"
    cfg = {
        "enabled": (await get_setting("bk_auto", "0")) == "1",
        "time": await get_setting("bk_time", "03:00") or "03:00",
        "interval_h": int(await get_setting("bk_interval_h", "24") or 24),
        "keep": int(await get_setting("bk_keep", "14") or 14),
        "timezone": tz_name,
    }
    last = float(await get_setting("bk_last_run", "0") or 0)
    tz = ZoneInfo(tz_name)
    now = datetime.now(tz)
    cfg["last_run"] = datetime.fromtimestamp(last, tz).strftime("%d.%m.%Y %H:%M") if last else ""
    cfg["next_run"] = (_last_slot(now, cfg["time"], cfg["interval_h"]) + timedelta(hours=cfg["interval_h"])).strftime("%d.%m.%Y %H:%M")
    return cfg


async def save_backup_schedule(enabled: bool, time: str, interval_h: int, keep: int, timezone: str):
    ZoneInfo(timezone)  # raises on an unknown zone
    datetime.strptime(time, "%H:%M")
    if interval_h not in AUTO_INTERVALS:
        raise ValueError("interval")
    await set_setting("bk_auto", "1" if enabled else "0")
    await set_setting("bk_time", time)
    await set_setting("bk_interval_h", str(interval_h))
    await set_setting("bk_keep", str(keep))
    await set_setting("tg_timezone", timezone)  # one timezone for the panel: backups and the daily report


def _last_slot(now: datetime, time_str: str, interval_h: int) -> datetime:
    """Latest run time <= now. Runs fall on `time` and every interval_h after it;
    anchored to a Monday so weekly backups land on the same weekday."""
    h, m = map(int, time_str.split(":"))
    anchor = datetime(2000, 1, 3, h, m, tzinfo=now.tzinfo)
    step = timedelta(hours=interval_h)
    return anchor + step * ((now - anchor) // step)


def prune_auto_backups(keep: int) -> int:
    """Deletes the oldest automatic backups beyond `keep`; manual ones are never touched. 0 = keep all."""
    if keep <= 0:
        return 0
    old = sorted(BACKUPS_DIR.glob(AUTO_PREFIX + "*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)[keep:]
    for path in old:
        path.unlink(missing_ok=True)
    return len(old)


async def run_scheduled_backup(now: Optional[datetime] = None) -> Optional[Dict[str, Any]]:
    cfg = await get_backup_schedule()
    if not cfg["enabled"]:
        return None
    now = now or datetime.now(ZoneInfo(cfg["timezone"]))
    slot = _last_slot(now, cfg["time"], cfg["interval_h"])
    if float(await get_setting("bk_last_run", "0") or 0) >= slot.timestamp():
        return None
    await set_setting("bk_last_run", str(now.timestamp()))  # before the run, so a failing backup is not retried every 30 s
    result = await create_backup(note="Автобекап", auto=True)
    prune_auto_backups(cfg["keep"])
    return result


async def auto_backup_loop():
    from app import notifier as notifier_mod
    while True:
        await asyncio.sleep(30)
        try:
            result = await run_scheduled_backup()
            if result and result.get("telegram_error"):
                await notifier_mod.panel_event("Автобекап не ушёл в Telegram", result["telegram_error"], ok=False)
        except Exception as e:
            logger.exception("Scheduled backup failed")
            await notifier_mod.panel_event("Автобекап не создан", str(e), ok=False)
