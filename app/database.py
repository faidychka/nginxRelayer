import json
import aiosqlite
from typing import List, Dict, Any, Optional
from app.config import DB_PATH

CREATE_TABLES_SQL = """
CREATE TABLE IF NOT EXISTS nodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    domain TEXT NOT NULL UNIQUE,
    upstream_host TEXT NOT NULL,
    port INTEGER NOT NULL DEFAULT 443,
    country_code TEXT NOT NULL DEFAULT 'XX',
    enabled INTEGER NOT NULL DEFAULT 1,
    total_rx_bytes INTEGER NOT NULL DEFAULT 0,
    total_tx_bytes INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript(CREATE_TABLES_SQL)
        await db.commit()

async def get_setting(key: str, default: Optional[str] = None) -> Optional[str]:
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT value FROM settings WHERE key = ?", (key,)) as cursor:
            row = await cursor.fetchone()
            return row[0] if row else default

async def set_setting(key: str, value: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value)
        )
        await db.commit()

async def get_panel_settings() -> Dict[str, Any]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT key, value FROM settings WHERE key LIKE 'panel_%'") as cursor:
            rows = await cursor.fetchall()
            settings_map = {row["key"]: row["value"] for row in rows}

    return {
        "enabled": settings_map.get("panel_enabled", "0") == "1",
        "domain": settings_map.get("panel_domain", "").strip().lower(),
        "port": int(settings_map.get("panel_port", "443")),
        "cert_type": settings_map.get("panel_cert_type", "self_signed"),
        "custom_cert": settings_map.get("panel_custom_cert", ""),
        "custom_key": settings_map.get("panel_custom_key", "")
    }

async def save_panel_settings(
    enabled: bool,
    domain: str,
    port: int = 443,
    cert_type: str = "self_signed",
    custom_cert: str = "",
    custom_key: str = ""
):
    async with aiosqlite.connect(DB_PATH) as db:
        entries = [
            ("panel_enabled", "1" if enabled else "0"),
            ("panel_domain", domain.strip().lower()),
            ("panel_port", str(port)),
            ("panel_cert_type", cert_type.strip()),
            ("panel_custom_cert", custom_cert.strip()),
            ("panel_custom_key", custom_key.strip())
        ]
        for k, v in entries:
            await db.execute(
                "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (k, v)
            )
        await db.commit()

async def get_all_nodes() -> List[Dict[str, Any]]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM nodes ORDER BY id ASC") as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]

async def get_enabled_nodes() -> List[Dict[str, Any]]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM nodes WHERE enabled = 1 ORDER BY id ASC") as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]

async def get_node_by_id(node_id: int) -> Optional[Dict[str, Any]]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM nodes WHERE id = ?", (node_id,)) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None

async def get_node_by_domain(domain: str) -> Optional[Dict[str, Any]]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM nodes WHERE domain = ?", (domain.strip().lower(),)) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None

async def create_node(name: str, domain: str, upstream_host: str, port: int = 443, country_code: str = "XX") -> int:
    clean_domain = domain.strip().lower()
    clean_upstream = upstream_host.strip() if upstream_host else clean_domain
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            """
            INSERT INTO nodes (name, domain, upstream_host, port, country_code, enabled)
            VALUES (?, ?, ?, ?, ?, 1)
            """,
            (name.strip(), clean_domain, clean_upstream, port, country_code.strip().upper())
        )
        await db.commit()
        return cursor.lastrowid

async def toggle_node(node_id: int, enabled: Optional[bool] = None) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        if enabled is None:
            await db.execute("UPDATE nodes SET enabled = 1 - enabled WHERE id = ?", (node_id,))
        else:
            await db.execute("UPDATE nodes SET enabled = ? WHERE id = ?", (1 if enabled else 0, node_id))
        await db.commit()
        return True

async def delete_node(node_id: int) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM nodes WHERE id = ?", (node_id,))
        await db.commit()
        return True

async def update_node(node_id: int, name: str, domain: str, upstream_host: str, port: int, country_code: str) -> bool:
    clean_domain = domain.strip().lower()
    clean_upstream = upstream_host.strip() if upstream_host else clean_domain
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            UPDATE nodes
            SET name = ?, domain = ?, upstream_host = ?, port = ?, country_code = ?
            WHERE id = ?
            """,
            (name.strip(), clean_domain, clean_upstream, port, country_code.strip(), node_id)
        )
        await db.commit()
        return True

async def update_traffic_totals(traffic_updates: Dict[str, Dict[str, int]]):
    """
    traffic_updates: {domain: {'rx': bytes, 'tx': bytes}}
    """
    if not traffic_updates:
        return
    async with aiosqlite.connect(DB_PATH) as db:
        for domain, stats in traffic_updates.items():
            rx = stats.get('rx', 0)
            tx = stats.get('tx', 0)
            if rx > 0 or tx > 0:
                await db.execute(
                    """
                    UPDATE nodes 
                    SET total_rx_bytes = total_rx_bytes + ?,
                        total_tx_bytes = total_tx_bytes + ?
                    WHERE domain = ?
                    """,
                    (rx, tx, domain.lower())
                )
        await db.commit()


STREAM_DEFAULTS: Dict[str, Any] = {
    "listen_port": 443,
    "worker_connections": 4096,
    "proxy_connect_timeout": 10,
    "proxy_timeout": 3600,
    "preread_timeout": 30,
    "reuseport": False,
    "so_keepalive": True,
    "tcp_nodelay": True,
    "proxy_protocol": False,
    "limit_conn": 0,
    "default_action": "reject",
    "default_upstream": "",
    "access_log": True,
}


async def get_stream_settings() -> Dict[str, Any]:
    raw = await get_setting("stream_settings")
    stored = json.loads(raw) if raw else {}
    return {k: stored.get(k, v) for k, v in STREAM_DEFAULTS.items()}


async def save_stream_settings(values: Dict[str, Any]):
    await set_setting("stream_settings", json.dumps(values))
