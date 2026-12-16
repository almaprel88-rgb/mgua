"""Multi-user MGUA server: SQLite storage for unlimited isolated students + lk.msal.ru API sync."""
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
import sqlite3
import time
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from ai_engine import detect_subject, format_lecture_markdown, ocr_image_data_url, solve_or_process
from msal_client import get_challenge, login_with_altcha, sync_msal_account

DATA_DIR = Path(os.environ.get("MGUA_DATA_DIR", "/var/lib/mgua"))
PUBLIC_DIR = Path(os.environ.get("MGUA_PUBLIC_DIR", "/opt/mgua/public"))
DB_PATH = DATA_DIR / "mgua.db"
SECRET_PATH = DATA_DIR / "secret.key"

SYNC_INTERVAL_SEC = int(os.environ.get("MGUA_SYNC_INTERVAL", "900"))
ACTIVE_WINDOW_SEC = int(os.environ.get("MGUA_ACTIVE_WINDOW", str(14 * 86400)))
MAX_CONCURRENT_SYNCS = int(os.environ.get("MGUA_MAX_CONCURRENT_SYNCS", "4"))
TOKEN_TTL_SEC = 60 * 60 * 24 * 180  # 180 days

_user_locks: dict[str, asyncio.Lock] = {}
_rate_buckets: dict[str, list[float]] = {}
_sync_sem = asyncio.Semaphore(MAX_CONCURRENT_SYNCS)
_bg_task: asyncio.Task[Any] | None = None
_SECRET: str = ""


def _load_secret() -> str:
    global _SECRET
    if _SECRET:
        return _SECRET
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if SECRET_PATH.exists():
        _SECRET = SECRET_PATH.read_text(encoding="utf-8").strip()
        if len(_SECRET) >= 32:
            return _SECRET
    _SECRET = secrets.token_hex(32)
    fd = os.open(SECRET_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(_SECRET + "\n")
    return _SECRET


def _db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def _init_db() -> None:
    _load_secret()
    conn = _db()
    try:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                uid TEXT PRIMARY KEY,
                label TEXT NOT NULL DEFAULT 'Студент',
                cookies_json TEXT,
                campus_json TEXT,
                state_json TEXT,
                connected INTEGER NOT NULL DEFAULT 0,
                needs_login INTEGER NOT NULL DEFAULT 1,
                synced_at TEXT,
                last_error TEXT NOT NULL DEFAULT '',
                last_seen REAL NOT NULL DEFAULT 0,
                created_at REAL NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_users_active
                ON users(connected, needs_login, last_seen);
            CREATE TABLE IF NOT EXISTS lectures (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uid TEXT NOT NULL,
                subject TEXT NOT NULL,
                title TEXT NOT NULL,
                content_md TEXT NOT NULL,
                summary TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_lectures_uid_subj
                ON lectures(uid, subject, created_at DESC);
        """)
        conn.commit()
    finally:
        conn.close()
    try:
        os.chmod(DB_PATH, 0o600)
    except OSError:
        pass


def _rate_limit(key: str, limit: int, window_sec: int = 60) -> None:
    now = time.time()
    hits = [t for t in _rate_buckets.get(key, []) if now - t < window_sec]
    if len(hits) >= limit:
        raise HTTPException(status_code=429, detail="Слишком много запросов. Подожди минуту.")
    hits.append(now)
    _rate_buckets[key] = hits
    # Keep memory bounded if many unique IPs hit the server
    if len(_rate_buckets) > 4096:
        cutoff = now - window_sec
        for k in [k for k, v in _rate_buckets.items() if not v or v[-1] < cutoff]:
            _rate_buckets.pop(k, None)


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _uid_for_username(username: str) -> str:
    norm = username.strip().lower()
    return hmac.new(_load_secret().encode("utf-8"), norm.encode("utf-8"), hashlib.sha256).hexdigest()[:24]


def _sign_token(uid: str) -> str:
    payload = {"uid": uid, "exp": int(time.time()) + TOKEN_TTL_SEC}
    b = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii").rstrip("=")
    sig = hmac.new(_load_secret().encode("utf-8"), b.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b}.{sig}"


def _verify_token(token: str) -> str | None:
    try:
        b, sig = token.split(".", 1)
        expected = hmac.new(_load_secret().encode("utf-8"), b.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        pad = "=" * (-len(b) % 4)
        payload = json.loads(base64.urlsafe_b64decode(b + pad).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return str(payload.get("uid") or "")
    except Exception:
        return None


def _get_lock(uid: str) -> asyncio.Lock:
    lock = _user_locks.get(uid)
    if lock is None:
        lock = asyncio.Lock()
        _user_locks[uid] = lock
    return lock


def _get_user_row(uid: str) -> dict[str, Any] | None:
    conn = _db()
    try:
        row = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def _touch_user(uid: str) -> None:
    conn = _db()
    try:
        conn.execute("UPDATE users SET last_seen = ? WHERE uid = ?", (time.time(), uid))
        conn.commit()
    finally:
        conn.close()


def _short_label(name: str, fallback: str = "Студент") -> str:
    parts = [p for p in str(name or "").strip().split() if p]
    if len(parts) >= 2:
        return " ".join(parts[:2])[:60]
    return (parts[0] if parts else fallback)[:60]


def _campus_response(row: dict[str, Any] | None) -> dict[str, Any]:
    if not row:
        return {
            "connected": False,
            "needsLogin": True,
            "status": "Войди в личный кабинет МГЮА.",
            "syncedAt": None,
            "lastError": "",
            "data": None,
            "periods46": {},
            "coverage46": [],
            "last45": {},
        }
    cached: dict[str, Any] = {}
    if row.get("campus_json"):
        try:
            cached = json.loads(row["campus_json"])
        except Exception:
            cached = {}
    return {
        "connected": bool(row.get("connected")) and not bool(row.get("needs_login")),
        "needsLogin": bool(row.get("needs_login")),
        "status": cached.get("status") or (row.get("last_error") or ("Данные МГЮА обновлены." if row.get("connected") else "Войди в личный кабинет МГЮА.")),
        "syncedAt": row.get("synced_at") or cached.get("syncedAt"),
        "lastError": row.get("last_error") or "",
        "data": cached.get("data"),
        "periods46": cached.get("periods46") or {},
        "coverage46": cached.get("coverage46") or [],
        "last45": cached.get("last45") or {},
        "user": {"id": row["uid"], "label": row.get("label") or "Студент"},
    }


async def _run_sync(uid: str) -> dict[str, Any]:
    async with _get_lock(uid):
        row = _get_user_row(uid)
        if not row or not row.get("cookies_json"):
            return _campus_response(row)
        try:
            cookies = json.loads(row["cookies_json"])
        except Exception:
            cookies = []
        if not cookies:
            return _campus_response(row)

        async with _sync_sem:
            result = await sync_msal_account(cookies)

        conn = _db()
        try:
            if result.get("ok"):
                new_cookies = json.dumps(result["cookies"], ensure_ascii=False) if result.get("cookies") else row["cookies_json"]
                name = (result.get("data") or {}).get("profile", {}).get("name", "")
                label = _short_label(name, row.get("label") or "Студент")
                campus_payload = {
                    "status": result.get("summary") or "Данные МГЮА обновлены с сервера.",
                    "syncedAt": result["syncedAt"],
                    "data": result["data"],
                    "periods46": result["periods46"],
                    "coverage46": result["coverage46"],
                    "last45": result["last45"],
                }
                conn.execute(
                    """UPDATE users
                       SET label = ?, cookies_json = ?, campus_json = ?,
                           connected = 1, needs_login = 0, synced_at = ?, last_error = ''
                       WHERE uid = ?""",
                    (label, new_cookies, json.dumps(campus_payload, ensure_ascii=False), result["syncedAt"], uid),
                )
                conn.commit()
            else:
                needs_login = 1 if result.get("needsLogin") else 0
                err = str(result.get("error") or "Не удалось обновить данные.")
                conn.execute(
                    """UPDATE users
                       SET cookies_json = CASE WHEN ? = 1 THEN NULL ELSE cookies_json END,
                           connected = CASE WHEN ? = 1 THEN 0 ELSE connected END,
                           needs_login = ?, last_error = ?
                       WHERE uid = ?""",
                    (needs_login, needs_login, needs_login, err, uid),
                )
                conn.commit()
            updated = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
            return _campus_response(dict(updated) if updated else None)
        finally:
            conn.close()


async def _background_loop() -> None:
    await asyncio.sleep(25)
    while True:
        try:
            cutoff = time.time() - ACTIVE_WINDOW_SEC
            conn = _db()
            try:
                rows = conn.execute(
                    """SELECT uid FROM users
                       WHERE connected = 1 AND needs_login = 0
                         AND cookies_json IS NOT NULL AND last_seen >= ?
                       ORDER BY last_seen DESC""",
                    (cutoff,),
                ).fetchall()
                uids = [r["uid"] for r in rows]
            finally:
                conn.close()

            for uid in uids:
                try:
                    await _run_sync(uid)
                except Exception:
                    pass
                await asyncio.sleep(0.5)
        except Exception:
            pass
        await asyncio.sleep(SYNC_INTERVAL_SEC)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _bg_task
    _init_db()
    _bg_task = asyncio.create_task(_background_loop())
    try:
        yield
    finally:
        if _bg_task:
            _bg_task.cancel()


app = FastAPI(title="MGUA Multi-User Server", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(https://185-70-184-64\.sslip\.io|https://almaprel88-rgb\.github\.io|https://mgua\.local|http://localhost(:\d+)?|http://127\.0\.0\.1(:\d+)?|null)$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


def current_user(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Войди в личный кабинет МГЮА")
    uid = _verify_token(authorization[7:].strip())
    if not uid:
        raise HTTPException(status_code=401, detail="Сессия недействительна — войди снова")
    row = _get_user_row(uid)
    if not row:
        raise HTTPException(status_code=401, detail="Сессия не найдена — войди снова")
    _touch_user(uid)
    return uid


class MsalLoginReq(BaseModel):
    username: str = Field(..., min_length=1, max_length=128)
    password: str = Field(..., min_length=1, max_length=256)
    altcha: str = Field(..., min_length=8, max_length=4096)


class UserStateReq(BaseModel):
    store: dict[str, Any] | None = None
    tasks: list[dict[str, Any]] | None = None


class AiChatReq(BaseModel):
    message: str = Field(default="", max_length=12000)
    mode: str = Field(default="auto", max_length=24)
    subject: str = Field(default="", max_length=180)
    images: list[str] = Field(default_factory=list, max_length=4)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=12)
    user_subjects: list[str] = Field(default_factory=list, max_length=80)


class LectureCreateReq(BaseModel):
    subject: str = Field(default="", max_length=180)
    raw_text: str = Field(default="", max_length=30000)
    images: list[str] = Field(default_factory=list, max_length=4)
    user_subjects: list[str] = Field(default_factory=list, max_length=80)


@app.get("/api/health")
async def health():
    conn = _db()
    try:
        total = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        active = conn.execute("SELECT COUNT(*) FROM users WHERE connected = 1 AND needs_login = 0").fetchone()[0]
    finally:
        conn.close()
    return {
        "ok": True,
        "mode": "multi-user",
        "users": total,
        "connectedUsers": active,
        "serverTime": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/msal/challenge")
async def msal_challenge(request: Request):
    _rate_limit("ch:" + _client_ip(request), limit=20, window_sec=60)
    try:
        return await get_challenge()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Не удалось получить проверку от lk.msal.ru: {e}")


@app.post("/api/msal/login")
async def msal_login(body: MsalLoginReq, request: Request):
    _rate_limit("login:" + _client_ip(request), limit=12, window_sec=60)
    username = body.username.strip()
    ok, cookies, user_data, err = await login_with_altcha(username, body.password, body.altcha)
    if not ok:
        raise HTTPException(status_code=401, detail=err or "Неверный логин, пароль или проверка")

    uid = _uid_for_username(username)
    label = _short_label((user_data or {}).get("name") or "", "Студент")
    now = time.time()
    cookies_str = json.dumps(cookies, ensure_ascii=False)

    conn = _db()
    try:
        existing = conn.execute("SELECT uid, label FROM users WHERE uid = ?", (uid,)).fetchone()
        if existing:
            conn.execute(
                """UPDATE users
                   SET label = CASE WHEN ? != 'Студент' THEN ? ELSE label END,
                       cookies_json = ?, connected = 1, needs_login = 0,
                       last_error = '', last_seen = ?
                   WHERE uid = ?""",
                (label, label, cookies_str, now, uid),
            )
        else:
            conn.execute(
                """INSERT INTO users (uid, label, cookies_json, connected, needs_login, last_seen, created_at)
                   VALUES (?, ?, ?, 1, 0, ?, ?)""",
                (uid, label, cookies_str, now, now),
            )
        conn.commit()
    finally:
        conn.close()

    synced = await _run_sync(uid)
    token = _sign_token(uid)
    synced["token"] = token
    return synced


@app.get("/api/me")
async def get_me(uid: str = Depends(current_user)):
    row = _get_user_row(uid)
    return {
        "id": uid,
        "label": (row or {}).get("label") or "Студент",
        "connected": bool((row or {}).get("connected")) and not bool((row or {}).get("needs_login")),
        "needsLogin": bool((row or {}).get("needs_login")),
        "syncedAt": (row or {}).get("synced_at"),
        "lastError": (row or {}).get("last_error") or "",
    }


@app.post("/api/msal/logout")
async def msal_logout(uid: str = Depends(current_user)):
    conn = _db()
    try:
        conn.execute(
            "UPDATE users SET cookies_json = NULL, connected = 0, needs_login = 1, last_error = 'Сессия отключена.' WHERE uid = ?",
            (uid,),
        )
        conn.commit()
    finally:
        conn.close()
    return {"ok": True}


@app.get("/api/campus")
async def get_campus(uid: str = Depends(current_user)):
    return _campus_response(_get_user_row(uid))


@app.post("/api/campus/sync")
async def trigger_sync(uid: str = Depends(current_user)):
    return await _run_sync(uid)


@app.get("/api/user-state")
async def get_user_state(uid: str = Depends(current_user)):
    row = _get_user_row(uid)
    if not row or not row.get("state_json"):
        return {}
    try:
        return json.loads(row["state_json"])
    except Exception:
        return {}


@app.put("/api/user-state")
async def put_user_state(body: UserStateReq, uid: str = Depends(current_user)):
    row = _get_user_row(uid)
    st: dict[str, Any] = {}
    if row and row.get("state_json"):
        try:
            st = json.loads(row["state_json"])
        except Exception:
            st = {}
    if body.store is not None:
        st["store"] = body.store
    if body.tasks is not None:
        st["tasks"] = body.tasks
    st["updatedAt"] = datetime.now(timezone.utc).isoformat()
    conn = _db()
    try:
        conn.execute("UPDATE users SET state_json = ? WHERE uid = ?", (json.dumps(st, ensure_ascii=False), uid))
        conn.commit()
    finally:
        conn.close()
    return {"ok": True, "updatedAt": st["updatedAt"]}


def _user_subjects_list(uid: str, extra: list[str] | None = None) -> list[str]:
    names: list[str] = []
    seen: set[str] = set()
    row = _get_user_row(uid)
    if row and row.get("campus_json"):
        try:
            data = json.loads(row["campus_json"]).get("data") or {}
            for x in (data.get("subjects") or []):
                n = str(x.get("name") or "").strip()
                if n and n.lower() not in seen:
                    seen.add(n.lower())
                    names.append(n)
            for x in (data.get("schedule") or []):
                n = str(x.get("subject") or "").strip()
                if n and n.lower() not in seen:
                    seen.add(n.lower())
                    names.append(n)
        except Exception:
            pass
    for n in (extra or []):
        n = str(n or "").strip()
        if n and n.lower() not in seen:
            seen.add(n.lower())
            names.append(n)
    return names


def _list_user_lectures(uid: str, subject: str | None = None) -> list[dict[str, Any]]:
    conn = _db()
    try:
        if subject:
            rows = conn.execute(
                "SELECT id, subject, title, content_md, summary, created_at FROM lectures WHERE uid = ? AND subject = ? ORDER BY id DESC",
                (uid, subject),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, subject, title, content_md, summary, created_at FROM lectures WHERE uid = ? ORDER BY id DESC LIMIT 200",
                (uid,),
            ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def _save_lecture(uid: str, subject: str, title: str, content_md: str, summary: str) -> dict[str, Any]:
    created_at = datetime.now(timezone.utc).isoformat()
    conn = _db()
    try:
        cur = conn.execute(
            "INSERT INTO lectures (uid, subject, title, content_md, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (uid, subject, title, content_md, summary, created_at),
        )
        conn.commit()
        return {
            "id": cur.lastrowid,
            "subject": subject,
            "title": title,
            "content_md": content_md,
            "summary": summary,
            "created_at": created_at,
        }
    finally:
        conn.close()


@app.get("/api/lectures")
async def api_list_lectures(subject: str | None = None, uid: str = Depends(current_user)):
    return {"ok": True, "lectures": _list_user_lectures(uid, subject)}


@app.post("/api/lectures")
async def api_create_lecture(body: LectureCreateReq, request: Request, uid: str = Depends(current_user)):
    _rate_limit("lec:" + uid, limit=20, window_sec=60)
    parts = [body.raw_text.strip()] if body.raw_text.strip() else []
    for img in body.images[:4]:
        if len(img) <= 3_500_000:
            txt = await asyncio.to_thread(ocr_image_data_url, img)
            if txt:
                parts.append(txt)
    combined = "\n\n".join(parts).strip()
    if not combined:
        raise HTTPException(status_code=400, detail="Не удалось получить текст лекции.")
    subjects = _user_subjects_list(uid, body.user_subjects)
    subj = detect_subject(combined, subjects, explicit_subject=body.subject)
    title, md, summary = format_lecture_markdown(combined, subj)
    saved = _save_lecture(uid, subj, title, md, summary)
    return {"ok": True, "lecture": saved}


@app.delete("/api/lectures/{lecture_id}")
async def api_delete_lecture(lecture_id: int, uid: str = Depends(current_user)):
    conn = _db()
    try:
        cur = conn.execute("DELETE FROM lectures WHERE id = ? AND uid = ?", (lecture_id, uid))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Лекция не найдена")
        return {"ok": True}
    finally:
        conn.close()


@app.post("/api/ai/chat")
async def api_ai_chat(body: AiChatReq, request: Request, uid: str = Depends(current_user)):
    _rate_limit("ai:" + uid, limit=25, window_sec=60)
    safe_images = [img for img in body.images[:4] if isinstance(img, str) and img.startswith("data:image/") and len(img) <= 3_500_000]
    subjects = _user_subjects_list(uid, body.user_subjects)
    lectures = _list_user_lectures(uid)
    res = await solve_or_process(
        message=body.message,
        mode=body.mode,
        subject=body.subject,
        images=safe_images,
        history=body.history,
        lectures=lectures,
        user_subjects=subjects,
    )
    if res.get("action") == "publish_lecture" and isinstance(res.get("lecture"), dict):
        lec = res["lecture"]
        saved = _save_lecture(uid, lec["subject"], lec["title"], lec["content_md"], lec.get("summary") or "")
        res["lecture"] = saved
    return res


@app.get("/")
async def index_page():
    index_file = PUBLIC_DIR / "index.html"
    if not index_file.exists():
        return JSONResponse({"ok": True, "message": "MGUA Multi-User API is running"})
    return FileResponse(index_file, media_type="text/html; charset=utf-8")


@app.get("/favicon.ico")
async def favicon():
    icon = PUBLIC_DIR / "icon-180.png"
    if icon.is_file():
        return FileResponse(icon, media_type="image/png")
    raise HTTPException(status_code=404, detail="Not found")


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
