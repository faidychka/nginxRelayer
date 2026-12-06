import asyncio
import logging
import re
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Request, Response, Form, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from typing import Literal
from pydantic import BaseModel, Field

from app.config import (
    ADMIN_USER,
    SESSION_MAX_AGE,
    SESSION_COOKIE_NAME,
    IS_NGINX_AVAILABLE,
    NGINX_CONF_PATH
)
from app.database import (
    init_db,
    get_all_nodes,
    get_node_by_id,
    get_node_by_domain,
    create_node,
    toggle_node,
    delete_node,
    update_node,
    get_panel_settings,
    save_panel_settings,
    get_stream_settings,
    save_stream_settings
)
from app.nginx_manager import apply_nginx_config, generate_nginx_config
from app.monitor import monitor
from app import notifier as notifier_mod
from app import migrator
from app import relaycheck
from app.notifier import notifier, get_log_config, save_log_config, build_daily_report
from app.sysstats import sysstats
from app.auth import (
    create_session_token,
    verify_session_token,
    check_credentials,
    require_auth
)
from app.backup_manager import (
    BACKUPS_DIR,
    create_backup,
    list_backups,
    restore_backup,
    get_backup_file_path,
    delete_backup_file,
    get_telegram_config,
    save_telegram_config,
    test_telegram_connection,
    send_backup_to_telegram,
    get_backup_schedule,
    save_backup_schedule,
    auto_backup_loop,
    AUTO_INTERVALS,
)
from app.ssl_manager import obtain_letsencrypt_certificate, check_domain_dns_resolves

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("nginx_relay")
logging.getLogger("httpx").setLevel(logging.WARNING)  # its INFO lines carry the bot token in the URL

BASE_DIR = Path(__file__).resolve().parent
# Cache-busting token so browsers pick up new JS/CSS after an update
ASSET_VERSION = str(int(max(
    (BASE_DIR / "static" / "js" / "app.js").stat().st_mtime,
    (BASE_DIR / "static" / "css" / "style.css").stat().st_mtime,
)))


async def nginx_retry_loop():
    """The first apply can fail at boot (network or DNS not up yet). Until it works nothing relays, so keep trying."""
    for attempt in range(1, 61):
        await asyncio.sleep(min(10 * attempt, 60))
        ok, msg = await apply_nginx_config()
        logger.info(f"Nginx retry #{attempt}: {msg}")
        if ok:
            await notifier_mod.panel_event("nginx заработал", f"Конфиг применён с попытки {attempt + 1}. {msg}")
            return
    await notifier_mod.panel_event("nginx так и не запустился", msg, ok=False)


async def cert_renewal_loop():
    """Let's Encrypt certs live 90 days; certbot --keep-until-expiring renews only in the last 30."""
    while True:
        await asyncio.sleep(12 * 3600)
        try:
            panel = await get_panel_settings()
            if panel["enabled"] and panel["cert_type"] == "letsencrypt" and panel["domain"]:
                ok, msg = await obtain_letsencrypt_certificate(panel["domain"])
                if ok:
                    await apply_nginx_config()
                else:
                    await notifier_mod.panel_event("Сертификат не продлился", f"{panel['domain']}: {msg}", ok=False)
                logger.info(f"Certificate renewal check: {msg}")
        except Exception as e:
            logger.exception("Certificate renewal failed")
            await notifier_mod.panel_event("Сертификат не продлился", str(e), ok=False)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database...")
    await init_db()
    
    logger.info("Ensuring initial Nginx configuration...")
    success, msg = await apply_nginx_config()
    logger.info(f"Nginx sync on startup: {msg}")

    logger.info("Starting background system monitor...")
    await monitor.init_metrics()
    monitor.start()
    renew_task = asyncio.create_task(cert_renewal_loop())
    backup_task = asyncio.create_task(auto_backup_loop())
    nginx_task = asyncio.create_task(nginx_retry_loop()) if not success else None
    notifier.start(monitor)
    nodes_now = await get_all_nodes()
    await notifier_mod.panel_event(
        "Панель запущена" if success else "Панель запущена, nginx с ошибкой",
        f"Нод: {len(nodes_now)}, включено: {sum(1 for n in nodes_now if n['enabled'])}. nginx: {msg}",
        ok=success,
    )

    yield

    logger.info("Shutting down monitor...")
    renew_task.cancel()
    backup_task.cancel()
    if nginx_task:
        nginx_task.cancel()
    await notifier.stop()
    await monitor.stop()

app = FastAPI(title="Nginx SNI Relay Panel", lifespan=lifespan)

# Static and Templates
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


def set_session_cookie(resp: Response, username: str):
    resp.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=create_session_token(username),
        httponly=True,
        samesite="lax",
        max_age=SESSION_MAX_AGE
    )


@app.middleware("http")
async def refresh_session(request: Request, call_next):
    """Sliding session: an active user is never logged out mid-work."""
    response = await call_next(request)
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user = verify_session_token(token)
    if user and time.time() - int(token.split(":")[1]) > 3600:
        set_session_cookie(response, user)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response

def render_template(template_name: str, status_code: int = 200, **context) -> HTMLResponse:
    template = templates.get_template(template_name)
    html_content = template.render(**context)
    return HTMLResponse(content=html_content, status_code=status_code)

# --- Auth Routes ---

@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if verify_session_token(token):
        return RedirectResponse(url="/", status_code=status.HTTP_302_FOUND)
    return render_template("login.html", error=None, asset_version=ASSET_VERSION)

@app.post("/login")
async def login_submit(
    request: Request,
    response: Response,
    username: str = Form(...),
    password: str = Form(...)
):
    if check_credentials(username.strip(), password.strip()):
        resp = RedirectResponse(url="/", status_code=status.HTTP_302_FOUND)
        set_session_cookie(resp, ADMIN_USER)
        return resp
    return render_template(
        "login.html",
        status_code=status.HTTP_401_UNAUTHORIZED,
        error="Неверный логин или пароль",
        asset_version=ASSET_VERSION
    )

@app.get("/logout")
async def logout():
    resp = RedirectResponse(url="/login", status_code=status.HTTP_302_FOUND)
    resp.delete_cookie(SESSION_COOKIE_NAME)
    return resp

# --- UI Route ---

@app.get("/", response_class=HTMLResponse)
async def index_page(request: Request, user: str = Depends(require_auth)):
    return render_template(
        "index.html",
        username=user,
        is_nginx_available=IS_NGINX_AVAILABLE,
        conf_path=str(NGINX_CONF_PATH),
        asset_version=ASSET_VERSION
    )

# --- API Models ---

class NodeCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)
    domain: str = Field(..., min_length=3, max_length=120)
    upstream_host: Optional[str] = Field(None, max_length=120)
    port: int = Field(443, ge=1, le=65535)
    country_code: str = Field("XX", min_length=1, max_length=10)

class PanelDomainRequest(BaseModel):
    enabled: bool = True
    domain: str = Field("", max_length=120)
    port: int = Field(443, ge=1, le=65535)
    cert_type: str = Field("self_signed")
    custom_cert: Optional[str] = Field("", max_length=15000)
    custom_key: Optional[str] = Field("", max_length=15000)

class StreamSettingsRequest(BaseModel):
    listen_port: int = Field(443, ge=1, le=65535)
    worker_connections: int = Field(4096, ge=256, le=262144)
    proxy_connect_timeout: int = Field(10, ge=1, le=300)
    proxy_timeout: int = Field(3600, ge=10, le=604800)
    preread_timeout: int = Field(30, ge=1, le=300)
    reuseport: bool = False
    so_keepalive: bool = True
    tcp_nodelay: bool = True
    proxy_protocol: bool = False
    limit_conn: int = Field(0, ge=0, le=100000)
    default_action: Literal["reject", "upstream"] = "reject"
    # host:port only, it is written verbatim into nginx.conf
    default_upstream: str = Field("", max_length=120, pattern=r"^$|^[A-Za-z0-9.\-]+:\d{1,5}$|^\[[0-9A-Fa-f:]+\]:\d{1,5}$")
    access_log: bool = True

class CreateBackupRequest(BaseModel):
    note: Optional[str] = ""
    send_tg: Optional[bool] = False

class TelegramSettingsRequest(BaseModel):
    bot_token: str = Field(..., max_length=120)
    chat_id: str = Field(..., max_length=80)
    topic_id: Optional[str] = Field("", max_length=80)
    auto_backup: Optional[bool] = False

# --- Protected API Routes ---

@app.get("/api/status")
async def get_system_status(_: str = Depends(require_auth)):
    nodes = await get_all_nodes()
    panel = await get_panel_settings()
    data = monitor.get_snapshot(nodes)
    data["panel"] = panel
    data["listen_port"] = (await get_stream_settings())["listen_port"]
    return data

@app.get("/api/system")
async def get_host_stats(_: str = Depends(require_auth)):
    return sysstats.snapshot()

@app.get("/api/nodes")
async def list_nodes(_: str = Depends(require_auth)):
    return await get_all_nodes()

@app.post("/api/nodes")
async def add_node(payload: NodeCreateRequest, _: str = Depends(require_auth)):
    domain = payload.domain.strip().lower()
    existing = await get_node_by_domain(domain)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Сервер с доменом '{domain}' уже существует"
        )

    upstream = payload.upstream_host.strip() if payload.upstream_host else domain

    node_id = await create_node(
        name=payload.name.strip(),
        domain=domain,
        upstream_host=upstream,
        port=payload.port,
        country_code=payload.country_code.strip()
    )

    # Apply configuration and reload Nginx
    success, message = await apply_nginx_config()
    if not success:
        # Rollback SQLite insertion if Nginx verification failed
        await delete_node(node_id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка Nginx: {message}. Изменения отменены."
        )

    nodes = await get_all_nodes()
    monitor.sync_nodes(nodes)

    await notifier_mod.panel_event("Нода добавлена", f"{notifier_mod.flag(payload.country_code)} {payload.name.strip()} — {domain} → {upstream}:{payload.port}")
    return {"success": True, "message": "Сервер успешно добавлен", "node_id": node_id}

@app.put("/api/nodes/{node_id}")
async def edit_node(node_id: int, payload: NodeCreateRequest, _: str = Depends(require_auth)):
    existing = await get_node_by_id(node_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Сервер не найден")

    new_domain = payload.domain.strip().lower()
    conflict = await get_node_by_domain(new_domain)
    if conflict and conflict["id"] != node_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Сервер с доменом '{new_domain}' уже существует"
        )

    upstream = payload.upstream_host.strip() if payload.upstream_host else new_domain

    await update_node(
        node_id=node_id,
        name=payload.name.strip(),
        domain=new_domain,
        upstream_host=upstream,
        port=payload.port,
        country_code=payload.country_code.strip()
    )

    success, message = await apply_nginx_config()
    if not success:
        # Rollback in DB to original values
        await update_node(
            node_id=node_id,
            name=existing["name"],
            domain=existing["domain"],
            upstream_host=existing["upstream_host"],
            port=existing["port"],
            country_code=existing["country_code"]
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка Nginx: {message}. Изменения отменены."
        )

    nodes = await get_all_nodes()
    monitor.sync_nodes(nodes)

    return {"success": True, "message": "Параметры ноды успешно сохранены"}

@app.post("/api/nodes/{node_id}/toggle")
async def toggle_node_status(node_id: int, _: str = Depends(require_auth)):
    node = await get_node_by_id(node_id)
    if not node:
        raise HTTPException(status_code=404, detail="Сервер не найден")

    # Toggle in DB
    await toggle_node(node_id)

    # Re-apply config
    success, message = await apply_nginx_config()
    if not success:
        # Revert toggle
        await toggle_node(node_id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка Nginx: {message}. Состояние возвращено назад."
        )

    nodes = await get_all_nodes()
    monitor.sync_nodes(nodes)

    await notifier_mod.panel_event("Нода выключена" if node["enabled"] else "Нода включена", f"{notifier_mod.flag(node['country_code'])} {node['name']} — {node['domain']}")
    return {"success": True, "message": "Статус локации изменён"}

@app.delete("/api/nodes/{node_id}")
async def remove_node(node_id: int, _: str = Depends(require_auth)):
    node = await get_node_by_id(node_id)
    if not node:
        raise HTTPException(status_code=404, detail="Сервер не найден")

    await delete_node(node_id)

    success, message = await apply_nginx_config()
    if not success:
        # Re-insert node back if config broke
        await create_node(
            name=node["name"],
            domain=node["domain"],
            upstream_host=node["upstream_host"],
            port=node["port"],
            country_code=node["country_code"]
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка Nginx при удалении: {message}. Удаление отменено."
        )

    nodes = await get_all_nodes()
    monitor.sync_nodes(nodes)

    await notifier_mod.panel_event("Нода удалена", f"{notifier_mod.flag(node['country_code'])} {node['name']} — {node['domain']}")
    return {"success": True, "message": "Сервер удалён"}

@app.get("/api/settings/stream")
async def api_get_stream_settings(_: str = Depends(require_auth)):
    return await get_stream_settings()

@app.post("/api/settings/stream")
async def api_save_stream_settings(payload: StreamSettingsRequest, _: str = Depends(require_auth)):
    if payload.default_action == "upstream" and not payload.default_upstream:
        raise HTTPException(status_code=400, detail="Укажите адрес резервного апстрима в формате host:port")
    old = await get_stream_settings()
    await save_stream_settings(payload.model_dump())
    success, message = await apply_nginx_config()
    if not success:
        await save_stream_settings(old)
        raise HTTPException(status_code=400, detail=f"Ошибка Nginx: {message}. Настройки отменены.")
    return {"success": True, "message": "Параметры стрима применены"}

@app.get("/api/config/preview")
async def preview_nginx_config(_: str = Depends(require_auth)):
    nodes = await get_all_nodes()
    enabled_nodes = [n for n in nodes if n["enabled"]]
    panel_settings = await get_panel_settings()
    config_text = generate_nginx_config(enabled_nodes, panel_settings, await get_stream_settings())
    return {"config": config_text}

@app.get("/api/settings/panel-domain")
@app.get("/api/settings/panel-domain/")
@app.get("/api/panel-domain")
@app.get("/api/panel-domain/")
async def get_panel_domain_settings(_: str = Depends(require_auth)):
    return await get_panel_settings()

@app.post("/api/settings/panel-domain")
@app.post("/api/settings/panel-domain/")
@app.post("/api/panel-domain")
@app.post("/api/panel-domain/")
async def update_panel_domain_settings(payload: PanelDomainRequest, _: str = Depends(require_auth)):
    old_settings = await get_panel_settings()
    
    # Sanitize domain: strip https://, http://, ports, slashes
    clean_domain = re.sub(r'^https?://', '', payload.domain.strip(), flags=re.IGNORECASE)
    clean_domain = clean_domain.split('/')[0].split(':')[0].strip().lower()

    if payload.enabled:
        if not clean_domain:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Укажите корректное доменное имя (например: panel.example.com)"
            )
        # Check basic domain syntax (no spaces, valid characters)
        if " " in clean_domain or not re.match(r'^[a-z0-9.-]+$', clean_domain):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Некорректное доменное имя '{clean_domain}'"
            )

    # Check for domain collisions with existing VPN nodes
    if clean_domain:
        conflict_node = await get_node_by_domain(clean_domain)
        if conflict_node:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Домен '{clean_domain}' уже используется VPN-нодой '{conflict_node['name']}'"
            )

    await save_panel_settings(
        enabled=payload.enabled,
        domain=clean_domain,
        port=payload.port,
        cert_type=payload.cert_type,
        custom_cert=payload.custom_cert or "",
        custom_key=payload.custom_key or ""
    )

    success, message = await apply_nginx_config()
    if not success:
        # Rollback settings in DB
        await save_panel_settings(
            enabled=old_settings["enabled"],
            domain=old_settings["domain"],
            port=old_settings["port"],
            cert_type=old_settings["cert_type"],
            custom_cert=old_settings["custom_cert"],
            custom_key=old_settings["custom_key"]
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ошибка Nginx: {message}. Настройки отменены."
        )

    # If Let's Encrypt is requested on an active domain, attempt issuance immediately
    if payload.enabled and payload.cert_type == "letsencrypt" and clean_domain:
        le_success, le_msg = await obtain_letsencrypt_certificate(clean_domain)
        if le_success:
            await apply_nginx_config()
            return {
                "success": True,
                "message": "Сертификат Let's Encrypt получен и применён"
            }
        else:
            return {
                "success": True,
                "warning": True,
                "message": f"Настройки сохранены (временный сертификат). Внимание: {le_msg}"
            }

    return {"success": True, "message": "Настройки домена панели успешно применены"}


@app.post("/api/settings/panel-domain/issue-cert")
@app.post("/api/settings/panel-domain/issue-cert/")
async def api_issue_letsencrypt_cert(_: str = Depends(require_auth)):
    panel_settings = await get_panel_settings()
    domain = panel_settings.get("domain", "").strip().lower()
    if not domain:
        raise HTTPException(status_code=400, detail="Сначала укажите и сохраните домен панели")
    
    # Ensure port 80 ACME route is active in Nginx
    await apply_nginx_config()

    success, msg = await obtain_letsencrypt_certificate(domain)
    if not success:
        raise HTTPException(status_code=400, detail=msg)

    # Save cert_type as letsencrypt
    await save_panel_settings(
        enabled=panel_settings["enabled"],
        domain=domain,
        port=panel_settings["port"],
        cert_type="letsencrypt",
        custom_cert="",
        custom_key=""
    )
    await apply_nginx_config()
    return {"success": True, "message": msg}


# --- Backups and Telegram API Routes ---

@app.get("/api/backups")
@app.get("/api/backups/")
async def api_list_backups(_: str = Depends(require_auth)):
    backups = list_backups()
    tg_config = await get_telegram_config()
    return {
        "backups": backups,
        "telegram": tg_config
    }

@app.post("/api/backups/create")
@app.post("/api/backups/create/")
async def api_create_backup(payload: CreateBackupRequest = None, _: str = Depends(require_auth)):
    note = payload.note if payload else ""
    send_tg = payload.send_tg if payload else False
    try:
        result = await create_backup(note=note, send_tg=send_tg)
        return {
            "success": True,
            "message": "Резервная копия успешно создана",
            "backup": result
        }
    except Exception as e:
        logger.exception("Failed to create backup")
        raise HTTPException(status_code=500, detail=f"Ошибка создания бекапа: {str(e)}")

class BackupScheduleRequest(BaseModel):
    enabled: bool = False
    time: str = Field("03:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    interval_h: int = 24
    keep: int = Field(14, ge=0, le=1000)
    timezone: str = Field("Europe/Moscow", max_length=64)

@app.get("/api/backups/schedule")
async def api_get_backup_schedule(_: str = Depends(require_auth)):
    return await get_backup_schedule()

@app.post("/api/backups/schedule")
async def api_save_backup_schedule(payload: BackupScheduleRequest, _: str = Depends(require_auth)):
    if payload.interval_h not in AUTO_INTERVALS:
        raise HTTPException(status_code=400, detail="Недопустимый интервал")
    try:
        await save_backup_schedule(**payload.model_dump())
    except Exception:
        raise HTTPException(status_code=400, detail="Неизвестный часовой пояс, пример: Europe/Moscow")
    cfg = await get_backup_schedule()
    msg = f"Автобекапы включены, следующий: {cfg['next_run']}" if cfg["enabled"] else "Автобекапы выключены"
    return {"success": True, "message": msg, "schedule": cfg}

class MigrateRequest(BaseModel):
    host: str = Field(..., min_length=1, max_length=253, pattern=r"^[A-Za-z0-9.\-:\[\]]+$")
    port: int = Field(22, ge=1, le=65535)
    username: str = Field("root", min_length=1, max_length=64, pattern=r"^[A-Za-z0-9._\-]+$")
    password: str = Field("", max_length=512)
    private_key: str = Field("", max_length=16384)
    passphrase: str = Field("", max_length=512)
    overwrite: bool = False

# install.sh puts a systemd path unit on the host that runs uninstall.sh once this file appears
UNINSTALL_FLAG = Path(__file__).resolve().parent.parent / "data" / ".uninstall"
UNINSTALL_WAIT = 15


class UninstallRequest(BaseModel):
    password: str = Field(..., max_length=256)
    send_backup: bool = False


@app.post("/api/uninstall")
async def api_uninstall(payload: UninstallRequest, user: str = Depends(require_auth)):
    if not check_credentials(user, payload.password):
        raise HTTPException(status_code=403, detail="Неверный пароль")
    if payload.send_backup:
        backup = await create_backup("Перед удалением панели", send_tg=True)
        if not backup["telegram_sent"]:
            reason = backup["telegram_error"] or "Telegram не настроен"
            raise HTTPException(status_code=502, detail=f"Бекап не ушёл в Telegram ({reason}), удаление отменено")
    await notifier_mod.panel_event("Панель удаляется с сервера", f"Запросил {user}", ok=False)
    UNINSTALL_FLAG.write_text(str(time.time()))
    # uninstall.sh removes the flag first; if it is still here the host hook is not installed
    for _ in range(UNINSTALL_WAIT * 2):
        await asyncio.sleep(0.5)
        if not UNINSTALL_FLAG.exists():
            return {"ok": True}
    UNINSTALL_FLAG.unlink(missing_ok=True)  # never leave it for a hook installed later
    return {"ok": False, "command": "sudo bash /opt/nginxRelayer/uninstall.sh"}


@app.post("/api/relay/check")
async def api_relay_check(_: str = Depends(require_auth)):
    return await relaycheck.run_check()

@app.get("/api/migrate")
async def api_migrate_status(_: str = Depends(require_auth)):
    return migrator.current.to_dict() if migrator.current else {"state": "idle"}

@app.post("/api/migrate")
async def api_migrate_start(payload: MigrateRequest, _: str = Depends(require_auth)):
    if not payload.password and not payload.private_key.strip():
        raise HTTPException(status_code=400, detail="Укажите пароль или SSH-ключ")
    try:
        job = migrator.start(payload.host.strip("[]"), payload.port, payload.username, payload.password,
                             payload.private_key, payload.passphrase, payload.overwrite)
    except RuntimeError as e:
        raise HTTPException(status_code=409, detail=str(e))
    return {"success": True, "message": "Перенос начат", "job": job.to_dict()}

@app.post("/api/migrate/ports")
async def api_migrate_recheck_ports(_: str = Depends(require_auth)):
    job = await migrator.recheck_ports()
    if not job:
        raise HTTPException(status_code=400, detail="Нет завершённого переноса")
    msg = "Все нужные порты открыты" if job.result["ports_ok"] else "Часть портов всё ещё закрыта"
    return {"success": True, "message": msg, "job": job.to_dict()}

@app.post("/api/migrate/cancel")
async def api_migrate_cancel(_: str = Depends(require_auth)):
    if not migrator.cancel():
        raise HTTPException(status_code=400, detail="Перенос не идёт")
    return {"success": True, "message": "Перенос отменяется"}

@app.get("/api/backups/{filename}/download")
async def api_download_backup(filename: str, _: str = Depends(require_auth)):
    file_path = get_backup_file_path(filename)
    if not file_path:
        raise HTTPException(status_code=404, detail="Файл резервной копии не найден")
    return FileResponse(
        path=str(file_path),
        filename=file_path.name,
        media_type="application/zip"
    )

@app.post("/api/backups/{filename}/restore")
async def api_restore_backup(filename: str, _: str = Depends(require_auth)):
    file_path = get_backup_file_path(filename)
    if not file_path:
        raise HTTPException(status_code=404, detail="Файл резервной копии не найден")
    try:
        result = await restore_backup(file_path)
        # Resync nodes in monitor
        nodes = await get_all_nodes()
        monitor.sync_nodes(nodes)
        return result
    except Exception as e:
        logger.exception("Failed to restore backup")
        raise HTTPException(status_code=400, detail=f"Ошибка при откате бекапа: {str(e)}")

@app.post("/api/backups/{filename}/send-tg")
async def api_send_backup_tg(filename: str, _: str = Depends(require_auth)):
    try:
        result = await send_backup_to_telegram(filename)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Ошибка отправки в Telegram: {str(e)}")

@app.delete("/api/backups/{filename}")
async def api_delete_backup(filename: str, _: str = Depends(require_auth)):
    success = delete_backup_file(filename)
    if not success:
        raise HTTPException(status_code=404, detail="Файл не найден")
    return {"success": True, "message": "Резервная копия удалена"}

@app.post("/api/backups/upload")
async def api_upload_backup(file: UploadFile = File(...), restore_now: bool = Form(False), _: str = Depends(require_auth)):
    if not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Поддерживаются только архивы .zip")
    
    clean_name = re.sub(r"[^a-zA-Z0-9_\-\.]", "_", file.filename)
    dest_path = BACKUPS_DIR / clean_name
    content = await file.read()
    dest_path.write_bytes(content)

    restore_msg = ""
    if restore_now:
        try:
            restore_res = await restore_backup(dest_path)
            nodes = await get_all_nodes()
            monitor.sync_nodes(nodes)
            restore_msg = f" и применена: {restore_res.get('message', '')}"
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Файл сохранен, но ошибка при восстановлении: {str(e)}")

    return {"success": True, "message": f"Резервная копия '{clean_name}' загружена{restore_msg}"}

@app.get("/api/settings/telegram")
@app.get("/api/settings/telegram/")
async def api_get_tg_settings(_: str = Depends(require_auth)):
    return await get_telegram_config()

@app.post("/api/settings/telegram")
@app.post("/api/settings/telegram/")
async def api_save_tg_settings(payload: TelegramSettingsRequest, _: str = Depends(require_auth)):
    await save_telegram_config(
        bot_token=payload.bot_token,
        chat_id=payload.chat_id,
        topic_id=payload.topic_id or "",
        auto_backup=payload.auto_backup or False
    )
    return {"success": True, "message": "Настройки Telegram успешно сохранены"}

class TelegramLogRequest(BaseModel):
    log_chat_id: str = Field("", max_length=80)
    notify_nodes: bool = True
    notify_panel: bool = True
    daily_report: bool = True
    report_time: str = Field("09:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    timezone: str = Field("Europe/Moscow", max_length=64)

@app.get("/api/settings/telegram/log")
async def api_get_tg_log(_: str = Depends(require_auth)):
    return await get_log_config()

@app.post("/api/settings/telegram/log")
async def api_save_tg_log(payload: TelegramLogRequest, _: str = Depends(require_auth)):
    try:
        await save_log_config(**payload.model_dump())
    except Exception:
        raise HTTPException(status_code=400, detail="Неизвестный часовой пояс, пример: Europe/Moscow")
    return {"success": True, "message": "Настройки логов сохранены"}

@app.post("/api/settings/telegram/report")
async def api_send_tg_report(_: str = Depends(require_auth)):
    """Sends the report for the period so far without resetting the daily counters."""
    try:
        await notifier.send_now(await build_daily_report(monitor))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"success": True, "message": "Отчёт отправлен"}

@app.post("/api/settings/telegram/test")
@app.post("/api/settings/telegram/test/")
async def api_test_tg_settings(payload: TelegramSettingsRequest, _: str = Depends(require_auth)):
    try:
        res = await test_telegram_connection(
            bot_token=payload.bot_token,
            chat_id=payload.chat_id,
            topic_id=payload.topic_id or ""
        )
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
