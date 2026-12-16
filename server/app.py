"""Two-user MGUA server: serves the web app, authenticates 2 isolated users, and syncs lk.msal.ru."""
from __future__ import annotations

import asyncio
import base64
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import time
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from msal_client import get_challenge, login_with_altcha, sync_msal_account

DATA_DIR = Path(os.environ.get("MGUA_DATA_DIR", "/var/lib/mgua"))
PUBLIC_DIR = Path(os.environ.get("MGUA_PUBLIC_DIR", "/opt/mgua/public"))
CONFIG_PATH = DATA_DIR / "config.json"
SYNC_INTERVAL_SEC = int(os.environ.get("MGUA_SYNC_INTERVAL", "900"))
TOKEN_TTL_SEC = 60 * 60 * 24 * 180  # 180 days

_user_locks: dict[str, asyncio.Lock] = {}
_login_attempts: dict[str, list[float]] = {}
_bg_task: asyncio.Task[Any] | None = None


def _write_private(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    raw = json.dumps(payload, ensure_ascii=False, indent=2)
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(raw)
    finally:
        pass
    os.replace(tmp, path)


def _hash_passcode(passcode: str, salt_hex: str | None = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", passcode.encode("utf-8"), salt, 120_000)
    return f"pbkdf2$120000${salt.hex()}${dk.hex()}"


def _verify_passcode(passcode: str, stored: str) -> bool:
    try:
        scheme, iters_s, salt_hex, dk_hex = stored.split("$", 3)
        if scheme != "pbkdf2":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", passcode.encode("utf-8"), bytes.fromhex(salt_hex), int(iters_s))
        return hmac.compare_digest(dk.hex(), dk_hex)
    except Exception:
        return False


def _load_config() -> dict[str, Any]:
    if CONFIG_PATH.exists():
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    # Generate initial 2-user config on first boot
    p1 = os.environ.get("MGUA_USER1_PASS") or secrets.token_urlsafe(8)
    p2 = os.environ.get("MGUA_USER2_PASS") or secrets.token_urlsafe(8)
    cfg = {
        "secret": secrets.token_hex(32),
        "users": {
            "user1": {"id": "user1", "label": "Пользователь 1", "passcode_hash": _hash_passcode(p1)},
            "user2": {"id": "user2", "label": "Пользователь 2", "passcode_hash": _hash_passcode(p2)},
        },
    }
    _write_private(CONFIG_PATH, cfg)
    init_path = DATA_DIR / "initial_passcodes.txt"
    fd = os.open(init_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(f"user1: {p1}\nuser2: {p2}\n")
    return cfg


def _sign_token(uid: str, secret: str) -> str:
    payload = {"uid": uid, "exp": int(time.time()) + TOKEN_TTL_SEC}
    b = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii").rstrip("=")
    sig = hmac.new(secret.encode("utf-8"), b.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b}.{sig}"


def _verify_token(token: str, secret: str) -> str | None:
    try:
        b, sig = token.split(".", 1)
        expected = hmac.new(secret.encode("utf-8"), b.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        pad = "=" * (-len(b) % 4)
        payload = json.loads(base64.urlsafe_b64decode(b + pad).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return str(payload.get("uid") or "")
    except Exception:
        return None


def _user_dir(uid: str) -> Path:
    return DATA_DIR / "users" / uid


def _read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _get_lock(uid: str) -> asyncio.Lock:
    if uid not in _user_locks:
        _user_locks[uid] = asyncio.Lock()
    return _user_locks[uid]


async def _run_sync(uid: str) -> dict[str, Any]:
    async with _get_lock(uid):
        udir = _user_dir(uid)
        cookies = _read_json(udir / "cookies.json", [])
        cached = _read_json(udir / "campus.json", {})
        if not cookies:
            return {
                "connected": False,
                "needsLogin": True,
                "status": "Личный кабинет МГЮА ещё не подключён.",
                "syncedAt": cached.get("syncedAt"),
                "lastError": "",
                "data": cached.get("data"),
                "periods46": cached.get("periods46") or {},
                "coverage46": cached.get("coverage46") or [],
                "last45": cached.get("last45") or {},
            }

        result = await sync_msal_account(cookies)
        if result.get("ok"):
            if result.get("cookies"):
                _write_private(udir / "cookies.json", result["cookies"])
            # Update display label if still default and student name is available
            name = (result.get("data") or {}).get("profile", {}).get("name", "")
            if name:
                cfg = _load_config()
                u = cfg["users"].get(uid)
                if u and u.get("label", "").startswith("Пользователь "):
                    parts = name.split()
                    u["label"] = " ".join(parts[:2]) if len(parts) >= 2 else name
                    _write_private(CONFIG_PATH, cfg)

            stored = {
                "connected": True,
                "needsLogin": False,
                "status": "Данные МГЮА обновлены с сервера.",
                "syncedAt": result["syncedAt"],
                "lastError": "",
                "data": result["data"],
                "periods46": result["periods46"],
                "coverage46": result["coverage46"],
                "last45": result["last45"],
            }
            _write_private(udir / "campus.json", stored)
            return stored

        needs_login = bool(result.get("needsLogin"))
        err = str(result.get("error") or "Не удалось обновить данные.")
        if needs_login and (udir / "cookies.json").exists():
            (udir / "cookies.json").unlink(missing_ok=True)
        out = {
            "connected": not needs_login,
            "needsLogin": needs_login,
            "status": err,
            "syncedAt": cached.get("syncedAt"),
            "lastError": err,
            "data": cached.get("data"),
            "periods46": cached.get("periods46") or {},
            "coverage46": cached.get("coverage46") or [],
            "last45": cached.get("last45") or {},
        }
        _write_private(udir / "campus.json", out)
        return out


async def _background_loop() -> None:
    await asyncio.sleep(20)
    while True:
        try:
            cfg = _load_config()
            for uid in list(cfg.get("users", {}).keys()):
                if (_user_dir(uid) / "cookies.json").exists():
                    try:
                        await _run_sync(uid)
                    except Exception:
                        pass
        except Exception:
            pass
        await asyncio.sleep(SYNC_INTERVAL_SEC)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _bg_task
    _load_config()
    _bg_task = asyncio.create_task(_background_loop())
    try:
        yield
    finally:
        if _bg_task:
            _bg_task.cancel()


app = FastAPI(title="MGUA Server", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(https://185-70-184-64\.sslip\.io|https://almaprel88-rgb\.github\.io|https://mgua\.local|http://localhost(:\d+)?|http://127\.0\.0\.1(:\d+)?|null)$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


def current_user(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Требуется вход в профиль")
    token = authorization[7:].strip()
    cfg = _load_config()
    uid = _verify_token(token, cfg["secret"])
    if not uid or uid not in cfg["users"]:
        raise HTTPException(status_code=401, detail="Сессия недействительна")
    return uid


class ProfileLoginReq(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=32)
    passcode: str = Field(..., min_length=1, max_length=128)


class ProfileUpdateReq(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=60)
    old_passcode: str | None = Field(default=None, max_length=128)
    new_passcode: str | None = Field(default=None, min_length=4, max_length=128)


class MsalLoginReq(BaseModel):
    username: str = Field(..., min_length=1, max_length=128)
    password: str = Field(..., min_length=1, max_length=256)
    altcha: str = Field(..., min_length=8, max_length=4096)


class UserStateReq(BaseModel):
    store: dict[str, Any] | None = None
    tasks: list[dict[str, Any]] | None = None


@app.get("/api/health")
async def health():
    return {"ok": True, "serverTime": datetime.now(timezone.utc).isoformat()}


@app.get("/api/profiles")
async def list_profiles():
    cfg = _load_config()
    return {
        "profiles": [
            {"id": u["id"], "label": u["label"]}
            for u in cfg["users"].values()
        ]
    }


@app.post("/api/auth/login")
async def profile_login(body: ProfileLoginReq, request: Request):
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    recent = [t for t in _login_attempts.get(ip, []) if now - t < 60]
    if len(recent) >= 12:
        raise HTTPException(status_code=429, detail="Слишком много попыток. Подожди минуту.")
    recent.append(now)
    _login_attempts[ip] = recent

    cfg = _load_config()
    u = cfg["users"].get(body.user_id)
    if not u or not _verify_passcode(body.passcode, u["passcode_hash"]):
        raise HTTPException(status_code=403, detail="Неверный код доступа")

    token = _sign_token(u["id"], cfg["secret"])
    return {"token": token, "user": {"id": u["id"], "label": u["label"]}}


@app.get("/api/me")
async def get_me(uid: str = Depends(current_user)):
    cfg = _load_config()
    u = cfg["users"][uid]
    udir = _user_dir(uid)
    cached = _read_json(udir / "campus.json", {})
    has_cookies = (udir / "cookies.json").exists()
    return {
        "id": u["id"],
        "label": u["label"],
        "connected": has_cookies and not cached.get("needsLogin"),
        "needsLogin": not has_cookies or bool(cached.get("needsLogin")),
        "syncedAt": cached.get("syncedAt"),
        "lastError": cached.get("lastError") or "",
    }


@app.post("/api/me/profile")
async def update_profile(body: ProfileUpdateReq, uid: str = Depends(current_user)):
    cfg = _load_config()
    u = cfg["users"][uid]
    if body.label:
        u["label"] = body.label.strip()[:60]
    if body.new_passcode:
        if not body.old_passcode or not _verify_passcode(body.old_passcode, u["passcode_hash"]):
            raise HTTPException(status_code=403, detail="Неверный текущий код доступа")
        u["passcode_hash"] = _hash_passcode(body.new_passcode)
    _write_private(CONFIG_PATH, cfg)
    return {"ok": True, "user": {"id": u["id"], "label": u["label"]}}


@app.get("/api/msal/challenge")
async def msal_challenge(uid: str = Depends(current_user)):
    _ = uid
    try:
        return await get_challenge()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Не удалось получить проверку от lk.msal.ru: {e}")


@app.post("/api/msal/login")
async def msal_login(body: MsalLoginReq, uid: str = Depends(current_user)):
    # Forward credentials + human-completed Altcha once; password is never stored.
    ok, cookies, _user_data, err = await login_with_altcha(body.username.strip(), body.password, body.altcha)
    if not ok:
        raise HTTPException(status_code=401, detail=err or "Неверный логин, пароль или проверка")
    udir = _user_dir(uid)
    _write_private(udir / "cookies.json", cookies)
    synced = await _run_sync(uid)
    return synced


@app.post("/api/msal/logout")
async def msal_logout(uid: str = Depends(current_user)):
    udir = _user_dir(uid)
    (udir / "cookies.json").unlink(missing_ok=True)
    cached = _read_json(udir / "campus.json", {})
    cached["connected"] = False
    cached["needsLogin"] = True
    cached["status"] = "Сессия МГЮА отключена."
    _write_private(udir / "campus.json", cached)
    return {"ok": True}


@app.get("/api/campus")
async def get_campus(uid: str = Depends(current_user)):
    udir = _user_dir(uid)
    has_cookies = (udir / "cookies.json").exists()
    cached = _read_json(udir / "campus.json", None)
    if cached is None:
        return {
            "connected": has_cookies,
            "needsLogin": not has_cookies,
            "status": "Подключи личный кабинет МГЮА." if not has_cookies else "Готово к обновлению.",
            "syncedAt": None,
            "lastError": "",
            "data": None,
            "periods46": {},
            "coverage46": [],
            "last45": {},
        }
    return cached


@app.post("/api/campus/sync")
async def trigger_sync(uid: str = Depends(current_user)):
    return await _run_sync(uid)


@app.get("/api/user-state")
async def get_user_state(uid: str = Depends(current_user)):
    st = _read_json(_user_dir(uid) / "state.json", {})
    return st


@app.put("/api/user-state")
async def put_user_state(body: UserStateReq, uid: str = Depends(current_user)):
    st = _read_json(_user_dir(uid) / "state.json", {})
    if body.store is not None:
        st["store"] = body.store
    if body.tasks is not None:
        st["tasks"] = body.tasks
    st["updatedAt"] = datetime.now(timezone.utc).isoformat()
    _write_private(_user_dir(uid) / "state.json", st)
    return {"ok": True, "updatedAt": st["updatedAt"]}


@app.get("/")
async def index_page():
    index_file = PUBLIC_DIR / "index.html"
    if not index_file.exists():
        return JSONResponse({"ok": True, "message": "MGUA API is running, public UI not uploaded yet"})
    return FileResponse(index_file, media_type="text/html; charset=utf-8")


@app.get("/{asset_path:path}")
async def static_asset(asset_path: str):
    if asset_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    safe = (PUBLIC_DIR / asset_path).resolve()
    try:
        safe.relative_to(PUBLIC_DIR.resolve())
    except ValueError:
        raise HTTPException(status_code=403, detail="Forbidden")
    if safe.is_file():
        return FileResponse(safe)
    raise HTTPException(status_code=404, detail="Not found")
