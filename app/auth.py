import hmac
import hashlib
import time
from typing import Optional
from fastapi import Request, HTTPException, status, Depends
from fastapi.responses import RedirectResponse
from app.config import ADMIN_USER, ADMIN_PASSWORD, SECRET_KEY, SESSION_COOKIE_NAME, SESSION_MAX_AGE

def create_session_token(username: str) -> str:
    timestamp = str(int(time.time()))
    payload = f"{username}:{timestamp}"
    signature = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}:{signature}"

def verify_session_token(token: Optional[str]) -> Optional[str]:
    if not token:
        return None
    try:
        parts = token.split(":")
        if len(parts) != 3:
            return None
        username, timestamp_str, sig = parts
        payload = f"{username}:{timestamp_str}"
        expected_sig = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()

        if not hmac.compare_digest(sig, expected_sig):
            return None

        timestamp = int(timestamp_str)
        if time.time() - timestamp > SESSION_MAX_AGE:
            return None

        if username != ADMIN_USER:
            return None

        return username
    except Exception:
        return None

def check_credentials(username: str, password: str) -> bool:
    is_user_valid = hmac.compare_digest(username.encode(), ADMIN_USER.encode())
    is_pass_valid = hmac.compare_digest(password.encode(), ADMIN_PASSWORD.encode())
    return is_user_valid and is_pass_valid

async def require_auth(request: Request) -> str:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user = verify_session_token(token)
    if not user:
        if request.url.path.startswith("/api/"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required"
            )
        raise HTTPException(
            status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            headers={"Location": "/login"}
        )
    return user
