"""Multi-user MGUA server: SQLite storage for unlimited isolated students + lk.msal.ru API sync."""
from __future__ import annotations

import asyncio
import base64
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import html as html_lib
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
import httpx
from pydantic import BaseModel, Field

from ai_engine import detect_subject, format_lecture_markdown, ocr_image_data_url, solve_or_process
from msal_client import get_challenge, login_with_altcha, sync_msal_account

DATA_DIR = Path(os.environ.get("MGUA_DATA_DIR", "/var/lib/mgua"))
PUBLIC_DIR = Path(os.environ.get("MGUA_PUBLIC_DIR", "/opt/mgua/public"))
DB_PATH = DATA_DIR / "mgua.db"
SECRET_PATH = DATA_DIR / "secret.key"
TG_CONFIG_PATH = DATA_DIR / "telegram.json"
MSK_TZ = timezone(timedelta(hours=3))

SYNC_INTERVAL_SEC = int(os.environ.get("MGUA_SYNC_INTERVAL", "900"))
ACTIVE_WINDOW_SEC = int(os.environ.get("MGUA_ACTIVE_WINDOW", str(14 * 86400)))
MAX_CONCURRENT_SYNCS = int(os.environ.get("MGUA_MAX_CONCURRENT_SYNCS", "4"))
TOKEN_TTL_SEC = 60 * 60 * 24 * 180  # 180 days

_user_locks: dict[str, asyncio.Lock] = {}
_rate_buckets: dict[str, list[float]] = {}
_sync_sem = asyncio.Semaphore(MAX_CONCURRENT_SYNCS)
_bg_task: asyncio.Task[Any] | None = None
_tg_task: asyncio.Task[Any] | None = None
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
            CREATE TABLE IF NOT EXISTS visits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ts REAL NOT NULL,
                msk_date TEXT NOT NULL,
                uid TEXT NOT NULL DEFAULT '',
                label TEXT NOT NULL DEFAULT 'Гость',
                ip TEXT NOT NULL DEFAULT '',
                device TEXT NOT NULL DEFAULT 'Web',
                client_kind TEXT NOT NULL DEFAULT 'Сайт (VPS)',
                path TEXT NOT NULL DEFAULT '/'
            );
            CREATE INDEX IF NOT EXISTS idx_visits_date
                ON visits(msk_date, ts DESC);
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
    global _bg_task, _tg_task
    _init_db()
    _bg_task = asyncio.create_task(_background_loop())
    _tg_task = asyncio.create_task(_telegram_loop())
    try:
        yield
    finally:
        if _bg_task:
            _bg_task.cancel()
        if _tg_task:
            _tg_task.cancel()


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
    v = _record_visit(request, uid=uid, path="/login")
    if v:
        asyncio.create_task(_notify_visit_if_enabled(v))
    token = _sign_token(uid)
    synced["token"] = token
    return synced


@app.get("/api/me")
async def get_me(request: Request, uid: str = Depends(current_user)):
    v = _record_visit(request, uid=uid, path="/me")
    if v:
        asyncio.create_task(_notify_visit_if_enabled(v))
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


# =============================================================================
# Visit Analytics & Daily Telegram Reporter (22:00 MSK + /report on demand)
# =============================================================================

def _detect_device(ua: str) -> str:
    u = (ua or "").lower()
    if "iphone" in u:
        return "iPhone"
    if "ipad" in u:
        return "iPad"
    if "android" in u:
        return "Планшет Android" if "mobile" not in u else "Телефон Android"
    if "windows" in u:
        return "Windows ПК"
    if "macintosh" in u or "mac os" in u:
        return "Mac"
    if "linux" in u:
        return "Linux"
    return "Браузер"


def _infer_client_kind(request: Request, explicit: str = "") -> str:
    if explicit and explicit.strip():
        return explicit.strip()[:40]
    origin = (request.headers.get("origin") or request.headers.get("referer") or "").lower()
    ua = (request.headers.get("user-agent") or "").lower()
    if "github.io" in origin:
        return "GitHub Pages"
    if "mgua.local" in origin:
        return "Приложение (APK)" if "android" in ua else ("Приложение (EXE)" if "windows" in ua else "Приложение")
    return "Сайт (VPS)"


def _record_visit(request: Request, uid: str = "", client_kind: str = "", path: str = "/") -> dict[str, Any] | None:
    try:
        ua = request.headers.get("user-agent", "")
        if any(b in ua.lower() for b in ("bot", "crawler", "spider", "curl/", "python-urllib", "uptime")):
            return None
        now = time.time()
        msk_date = datetime.fromtimestamp(now, MSK_TZ).strftime("%Y-%m-%d")
        ip = _client_ip(request)
        device = _detect_device(ua)
        ck = _infer_client_kind(request, client_kind)
        label = "Гость"
        if uid:
            row = _get_user_row(uid)
            if row and row.get("label"):
                label = str(row["label"]).strip() or "Студент"
        conn = _db()
        try:
            # If a logged-in student just hit GET / as "Гость" from the same IP within 3 min, upgrade that row to their real name!
            if uid:
                guest_row = conn.execute(
                    "SELECT id FROM visits WHERE uid = '' AND ip = ? AND ts >= ? ORDER BY id DESC LIMIT 1",
                    (ip, now - 180),
                ).fetchone()
                if guest_row:
                    conn.execute(
                        "UPDATE visits SET uid = ?, label = ?, device = ?, client_kind = ? WHERE id = ?",
                        (uid, label, device, ck, guest_row["id"]),
                    )
                    conn.commit()
                    return {"ts": now, "uid": uid, "label": label, "ip": ip, "device": device, "client_kind": ck}

            # Deduplicate same visitor + device + client within 15 minutes
            cutoff = now - 900
            if uid:
                recent = conn.execute(
                    "SELECT id FROM visits WHERE uid = ? AND device = ? AND client_kind = ? AND ts >= ? LIMIT 1",
                    (uid, device, ck, cutoff),
                ).fetchone()
            else:
                recent = conn.execute(
                    "SELECT id FROM visits WHERE uid = '' AND ip = ? AND device = ? AND client_kind = ? AND ts >= ? LIMIT 1",
                    (ip, device, ck, cutoff),
                ).fetchone()
            if recent:
                return None
            conn.execute(
                "INSERT INTO visits (ts, msk_date, uid, label, ip, device, client_kind, path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (now, msk_date, uid, label, ip, device, ck, (path or "/")[:80]),
            )
            conn.commit()
            return {"ts": now, "uid": uid, "label": label, "ip": ip, "device": device, "client_kind": ck}
        finally:
            conn.close()
    except Exception:
        return None


async def _notify_visit_if_enabled(visit: dict[str, Any] | None) -> None:
    if not visit:
        return
    cfg = _load_tg_config()
    if not cfg or not cfg.get("chat_id"):
        return
    if cfg.get("live_alerts", True) is False:
        return
    # Only alert immediately for identified students or real browser visits (avoid noisy raw GET / before token upgrade)
    if not visit.get("uid") and visit.get("client_kind") == "Сайт (VPS)":
        return
    t_str = datetime.fromtimestamp(visit["ts"], MSK_TZ).strftime("%H:%M")
    who = html_lib.escape(visit["label"]) if visit.get("uid") else f"Гость (<code>{html_lib.escape(visit['ip'])}</code>)"
    msg = (
        f"🔔 <b>Заход в МГЮА</b> · {t_str} МСК\n"
        f"👤 <b>{who}</b>\n"
        f"📱 {html_lib.escape(visit['device'])} · {html_lib.escape(visit['client_kind'])}"
    )
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            await _tg_send(client, str(cfg["token"]).strip(), cfg["chat_id"], msg)
    except Exception:
        pass


def _build_daily_report(msk_date: str) -> str:
    conn = _db()
    try:
        rows = conn.execute(
            "SELECT ts, uid, label, ip, device, client_kind FROM visits WHERE msk_date = ? ORDER BY ts ASC",
            (msk_date,),
        ).fetchall()
        total_users = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"]
        connected_users = conn.execute("SELECT COUNT(*) AS c FROM users WHERE connected = 1").fetchone()["c"]
    finally:
        conn.close()

    try:
        nice_date = datetime.strptime(msk_date, "%Y-%m-%d").strftime("%d.%m.%Y")
    except Exception:
        nice_date = msk_date

    if not rows:
        return (
            f"📊 <b>Отчёт МГЮА за {nice_date}</b>\n\n"
            f"Сегодня заходов пока не зафиксировано.\n"
            f"🎓 Всего студентов в базе: <b>{total_users}</b> (активных: {connected_users})"
        )

    students: dict[str, dict[str, Any]] = {}
    guests: dict[str, dict[str, Any]] = {}
    by_client: dict[str, int] = {}

    for r in rows:
        ck = r["client_kind"] or "Сайт (VPS)"
        by_client[ck] = by_client.get(ck, 0) + 1
        t_str = datetime.fromtimestamp(r["ts"], MSK_TZ).strftime("%H:%M")
        if r["uid"]:
            key = r["uid"]
            entry = students.setdefault(key, {"label": r["label"], "count": 0, "last": t_str, "devices": set(), "clients": set()})
            entry["label"] = r["label"] or entry["label"]
            entry["count"] += 1
            entry["last"] = t_str
            entry["devices"].add(r["device"])
            entry["clients"].add(ck)
        else:
            key = r["ip"] or "unknown"
            entry = guests.setdefault(key, {"ip": key, "count": 0, "last": t_str, "devices": set(), "clients": set()})
            entry["count"] += 1
            entry["last"] = t_str
            entry["devices"].add(r["device"])
            entry["clients"].add(ck)

    uniq_total = len(students) + len(guests)
    lines = [
        f"📊 <b>Отчёт МГЮА за {nice_date}</b>",
        "",
        f"👥 Уникальных посетителей: <b>{uniq_total}</b> (студентов: {len(students)}, гостей: {len(guests)})",
        f"🔁 Всего заходов: <b>{len(rows)}</b>",
    ]

    if students:
        lines.append("")
        lines.append("👤 <b>Кто заходил (студенты):</b>")
        for s in sorted(students.values(), key=lambda x: (-x["count"], x["last"])):
            dev = ", ".join(sorted(s["devices"]))
            cl = ", ".join(sorted(s["clients"]))
            lines.append(f"• <b>{html_lib.escape(s['label'])}</b> — {s['count']} зах. · {s['last']} МСК ({html_lib.escape(dev)}, {html_lib.escape(cl)})")

    if guests:
        lines.append("")
        lines.append("🌐 <b>Гости (без входа в ЛК):</b>")
        for g in sorted(guests.values(), key=lambda x: (-x["count"], x["last"]))[:12]:
            dev = ", ".join(sorted(g["devices"]))
            cl = ", ".join(sorted(g["clients"]))
            lines.append(f"• <code>{html_lib.escape(g['ip'])}</code> — {g['count']} зах. · {g['last']} МСК ({html_lib.escape(dev)}, {html_lib.escape(cl)})")
        if len(guests) > 12:
            lines.append(f"… и ещё {len(guests) - 12} гостей")

    if by_client:
        lines.append("")
        plat = " · ".join(f"{html_lib.escape(k)}: {v}" for k, v in sorted(by_client.items(), key=lambda kv: -kv[1]))
        lines.append(f"📱 <b>Откуда заходили:</b> {plat}")

    lines.append(f"🎓 <b>Студентов в базе:</b> {total_users} (подключено: {connected_users})")
    return "\n".join(lines)


def _load_tg_config() -> dict[str, Any] | None:
    if not TG_CONFIG_PATH.is_file():
        return None
    try:
        cfg = json.loads(TG_CONFIG_PATH.read_text(encoding="utf-8"))
        if isinstance(cfg, dict) and str(cfg.get("token") or "").strip():
            return cfg
    except Exception:
        pass
    return None


def _save_tg_config(cfg: dict[str, Any]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = TG_CONFIG_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, TG_CONFIG_PATH)
    try:
        os.chmod(TG_CONFIG_PATH, 0o600)
    except OSError:
        pass


async def _tg_send(client: httpx.AsyncClient, token: str, chat_id: int | str, text: str) -> bool:
    try:
        r = await client.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True},
        )
        return r.status_code == 200
    except Exception:
        return False


async def _telegram_loop() -> None:
    await asyncio.sleep(5)
    async with httpx.AsyncClient(timeout=20.0) as client:
        while True:
            try:
                cfg = _load_tg_config()
                if not cfg:
                    await asyncio.sleep(30)
                    continue

                token = str(cfg["token"]).strip()
                chat_id = cfg.get("chat_id")
                report_hour = int(cfg.get("report_hour_msk", 22))
                offset = int(cfg.get("offset", 0))
                dirty = False

                # 1. Poll incoming commands (/start, /report, /today, /yesterday)
                try:
                    r = await client.get(
                        f"https://api.telegram.org/bot{token}/getUpdates",
                        params={"offset": offset, "timeout": 0, "limit": 20},
                    )
                    if r.status_code == 200:
                        updates = r.json().get("result") or []
                        for upd in updates:
                            uid_upd = int(upd.get("update_id", 0))
                            if uid_upd >= offset:
                                offset = uid_upd + 1
                                cfg["offset"] = offset
                                dirty = True
                            msg = upd.get("message") or {}
                            m_chat = (msg.get("chat") or {}).get("id")
                            m_text = str(msg.get("text") or "").strip().lower()
                            if not m_chat:
                                continue
                            if not chat_id:
                                chat_id = m_chat
                                cfg["chat_id"] = chat_id
                                dirty = True
                                today_msk = datetime.now(MSK_TZ).strftime("%Y-%m-%d")
                                await _tg_send(
                                    client, token, chat_id,
                                    f"✅ <b>Бот отчётов МГЮА подключён!</b>\n"
                                    f"Ежедневный отчёт будет приходить каждый день в <b>{report_hour:02d}:00 МСК</b>.\n"
                                    f"Команды: /report — за сегодня, /yesterday — за вчера.\n\n"
                                    + _build_daily_report(today_msk),
                                )
                                continue
                            if str(m_chat) != str(chat_id):
                                continue
                            if m_text.startswith("/yesterday"):
                                y_msk = (datetime.now(MSK_TZ) - timedelta(days=1)).strftime("%Y-%m-%d")
                                await _tg_send(client, token, chat_id, _build_daily_report(y_msk))
                            elif m_text.startswith("/report") or m_text.startswith("/today") or m_text.startswith("/stats"):
                                t_msk = datetime.now(MSK_TZ).strftime("%Y-%m-%d")
                                await _tg_send(client, token, chat_id, _build_daily_report(t_msk))
                            elif m_text.startswith("/alerts"):
                                cur_state = cfg.get("live_alerts", True) is not False
                                cfg["live_alerts"] = not cur_state
                                dirty = True
                                state_txt = "ВКЛЮЧЕНЫ 🔔" if cfg["live_alerts"] else "ВЫКЛЮЧЕНЫ 🔕"
                                await _tg_send(client, token, chat_id, f"Мгновенные уведомления о каждом заходе: <b>{state_txt}</b>")
                            elif m_text.startswith("/start"):
                                await _tg_send(
                                    client, token, chat_id,
                                    f"✅ Бот активен. Ежедневный отчёт приходит в <b>{report_hour:02d}:00 МСК</b>.\n"
                                    f"Команды:\n"
                                    f"• /report — отчёт за сегодня\n"
                                    f"• /yesterday — отчёт за вчера\n"
                                    f"• /alerts — вкл/выкл мгновенные уведомления о заходах",
                                )
                except Exception:
                    pass

                # 2. Scheduled daily report at 22:00 MSK
                if chat_id:
                    now_msk = datetime.now(MSK_TZ)
                    today_msk = now_msk.strftime("%Y-%m-%d")
                    if now_msk.hour >= report_hour and cfg.get("last_sent_date") != today_msk:
                        if await _tg_send(client, token, chat_id, _build_daily_report(today_msk)):
                            cfg["last_sent_date"] = today_msk
                            dirty = True

                if dirty:
                    _save_tg_config(cfg)
            except Exception:
                pass
            await asyncio.sleep(12)


class VisitPingReq(BaseModel):
    client_kind: str = Field(default="Сайт (VPS)", max_length=40)
    path: str = Field(default="/", max_length=80)


@app.post("/api/visit")
async def api_visit(body: VisitPingReq, request: Request, authorization: str | None = Header(default=None)):
    uid = ""
    if authorization and authorization.startswith("Bearer "):
        uid = _verify_token(authorization[7:].strip()) or ""
    v = _record_visit(request, uid=uid, client_kind=body.client_kind, path=body.path)
    if v:
        asyncio.create_task(_notify_visit_if_enabled(v))
    return {"ok": True}


@app.get("/")
async def index_page(request: Request):
    _record_visit(request, uid="", client_kind="Сайт (VPS)", path="/")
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
