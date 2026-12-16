"""Direct HTTP client for https://lk.msal.ru/api (per-user cookie session, no stored passwords)."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
import json
import logging
import re
from typing import Any

import httpx

logger = logging.getLogger("mgua.msal")

BASE_URL = "https://lk.msal.ru/api"
ORIGIN = "https://lk.msal.ru"
MSK = timezone(timedelta(hours=3))
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Origin": ORIGIN,
    "Referer": ORIGIN + "/",
}


def serialize_cookies(jar: httpx.Cookies) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for c in jar.jar:
        out.append({
            "name": c.name,
            "value": c.value,
            "domain": c.domain,
            "path": c.path,
            "expires": c.expires,
            "secure": bool(c.secure),
        })
    return out


def load_cookies(items: list[dict[str, Any]] | None) -> httpx.Cookies:
    jar = httpx.Cookies()
    for item in items or []:
        name = item.get("name")
        value = item.get("value")
        if not name or value is None:
            continue
        jar.set(
            name,
            str(value),
            domain=item.get("domain") or "lk.msal.ru",
            path=item.get("path") or "/",
        )
    return jar


def _clean(v: Any) -> str:
    return re.sub(r"\s+", " ", str(v or "").replace("\u00a0", " ")).strip()


def _num_str(v: Any) -> str:
    if v is None or v == "":
        return ""
    if isinstance(v, (int, float)):
        if float(v).is_integer():
            return str(int(v))
        return f"{v:.2f}".rstrip("0").rstrip(".")
    return _clean(v).replace(",", ".")


def _short_name(full: Any) -> str:
    s = _clean(full)
    if not s:
        return ""
    parts = s.split(" ")
    if len(parts) == 1:
        return parts[0]
    out = [parts[0]]
    for p in parts[1:3]:
        if p:
            out.append(p[0] + ".")
    return " ".join(out)


def _iso_date(raw: Any) -> str:
    s = _clean(raw)
    if not s:
        return ""
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        year = int(m.group(1))
        if year < 2000 or year > 2100:
            return ""
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    m = re.match(r"^(\d{2})\.(\d{2})\.(\d{4})", s)
    if m:
        year = int(m.group(3))
        if year < 2000 or year > 2100:
            return ""
        return f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
    return ""


def _hm(raw: Any) -> str:
    s = _clean(raw)
    m = re.search(r"(\d{2}):(\d{2})", s)
    return f"{m.group(1)}:{m.group(2)}" if m else ""


async def get_challenge() -> dict[str, Any]:
    async with httpx.AsyncClient(headers=HEADERS, timeout=15.0, follow_redirects=True) as client:
        r = await client.get(f"{BASE_URL}/auth/challenge")
        r.raise_for_status()
        return r.json()


async def login_with_altcha(username: str, password: str, altcha: str) -> tuple[bool, list[dict[str, Any]], dict[str, Any] | None, str]:
    async with httpx.AsyncClient(headers=HEADERS, timeout=20.0, follow_redirects=True) as client:
        r = await client.post(
            f"{BASE_URL}/auth/web",
            json={"username": username, "password": password, "altcha": altcha},
        )
        if r.status_code >= 400:
            msg = f"Ошибка входа ({r.status_code})"
            try:
                body = r.json()
                if isinstance(body, dict) and body.get("message"):
                    raw_msg = body["message"]
                    msg = ", ".join(map(str, raw_msg)) if isinstance(raw_msg, list) else str(raw_msg)
            except Exception:
                pass
            return False, [], None, msg
        data = None
        try:
            data = r.json()
        except Exception:
            data = {}
        cookies = serialize_cookies(client.cookies)
        return True, cookies, data, ""


async def _authed_get(client: httpx.AsyncClient, path: str, params: dict[str, Any] | None = None) -> httpx.Response:
    r = await client.get(f"{BASE_URL}{path}", params=params)
    if r.status_code == 401:
        ref = await client.post(f"{BASE_URL}/auth/web/refresh")
        if ref.status_code < 400:
            r = await client.get(f"{BASE_URL}{path}", params=params)
    return r


def _build_institute_semester(course: int, semester: int, disciplines: list[dict[str, Any]], details_raw: Any) -> dict[str, Any]:
    period = f"{course} курс, {semester} семестр"
    detail_by_name: dict[str, dict[str, Any]] = {}
    if isinstance(details_raw, list):
        for item in details_raw:
            if isinstance(item, dict) and item.get("discipline"):
                detail_by_name[_clean(item["discipline"])] = item

    subjects: list[dict[str, Any]] = []
    admissions: list[dict[str, Any]] = []
    grades: list[dict[str, Any]] = []

    for disc in sorted(disciplines, key=lambda d: _clean(d.get("name", ""))):
        name = _clean(disc.get("name"))
        if not name:
            continue
        disc_type = _clean(disc.get("type") or "Дисциплина")
        profs = disc.get("professors")
        teacher = ", ".join(_clean(p) for p in profs if _clean(p)) if isinstance(profs, list) else _clean(profs)

        det = detail_by_name.get(name) or {}
        raw_modules = det.get("modules") if isinstance(det.get("modules"), list) else []
        access_total = bool(det.get("accessTotal"))
        status = "Допущен" if access_total else "Не допущен"
        note = _clean(det.get("info"))[:1000]

        total_sum = 0.0
        modules_out: list[dict[str, Any]] = []
        subject_grades: list[dict[str, Any]] = []

        for mod in raw_modules:
            if not isinstance(mod, dict):
                continue
            mod_title = _clean(mod.get("module") or mod.get("name") or "Модуль")
            med = mod.get("mediumScore")
            debt = mod.get("debtBall")
            try:
                total_sum += float(med or 0)
            except (TypeError, ValueError):
                pass
            themes = mod.get("themes") if isinstance(mod.get("themes"), list) else []
            missed_total_cents = 0
            mod_access = False
            mod_grades: list[dict[str, Any]] = []

            for th in themes:
                if not isinstance(th, dict):
                    continue
                if th.get("access"):
                    mod_access = True
                topic = _clean(th.get("theme") or th.get("name"))
                items = th.get("items") if isinstance(th.get("items"), list) else []
                for it in items:
                    if not isinstance(it, dict):
                        continue
                    try:
                        missed_total_cents += round(float(it.get("missedBall") or 0) * 100)
                    except (TypeError, ValueError):
                        pass
                    is_missed = bool(it.get("missed"))
                    ball = it.get("ball")
                    has_ball = ball is not None and _clean(ball) != "" and not (isinstance(ball, (int, float)) and ball == 0 and not _iso_date(it.get("date")) and not _clean(it.get("professor")))
                    if not is_missed and not has_ball:
                        continue
                    val = "Пропуск" if is_missed else _num_str(ball)
                    d_iso = _iso_date(it.get("date"))
                    prof_short = _short_name(it.get("professor"))
                    g_entry = {
                        "subject": name,
                        "value": val,
                        "date": d_iso,
                        "type": f"Занятие · {prof_short}" if prof_short else "Занятие",
                        "period": period,
                        "module": mod_title,
                        "topic": topic,
                    }
                    mod_grades.append(g_entry)
                    subject_grades.append(g_entry)

            missed_val = round(missed_total_cents / 100.0, 2)
            modules_out.append({
                "title": mod_title,
                "current": _num_str(med if med is not None else 0),
                "debt": _num_str(debt) if debt not in (None, "", 0, 0.0) else "",
                "admission": "Допущен" if mod_access else "Не допущен",
                "missed": _num_str(missed_val) if missed_val else "",
                "result": _num_str(med if med is not None else 0),
                "expanded": True,
                "grades": mod_grades,
            })

        bars = _num_str(round(total_sum, 2))
        detail49 = {
            "note": note,
            "bars": bars,
            "modules": modules_out,
            "grades": [],
            "expanded": True,
        }
        subj_row: dict[str, Any] = {
            "name": name,
            "period": period,
            "type": disc_type,
            "current": bars or "0",
            "admission": status,
            "detail49": json.dumps(detail49, ensure_ascii=False),
        }
        if teacher:
            subj_row["teacher"] = teacher[:600]
        subjects.append(subj_row)
        admissions.append({
            "subject": name,
            "status": status,
            "period": period,
            "note": note or f"{disc_type} · Текущий результат: {bars or '0'}",
        })
        grades.extend(subject_grades)

    return {
        "period": period,
        "subjects": subjects,
        "admissions": admissions,
        "grades": grades,
    }


def _parse_schedule(raw: Any) -> tuple[list[dict[str, Any]], list[str]]:
    lessons: list[dict[str, Any]] = []
    days: set[str] = set()

    if isinstance(raw, list):
        day_entries = [(item.get("title") if isinstance(item, dict) else "", item) for item in raw]
    elif isinstance(raw, dict):
        day_entries = list(raw.items())
    else:
        return lessons, []

    for key, day_obj in day_entries:
        if not isinstance(day_obj, dict):
            continue
        day_date = _iso_date(day_obj.get("title") or key)
        if day_date:
            days.add(day_date)
        items = day_obj.get("data")
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, dict):
                continue
            subject = _clean(item.get("discipline") or item.get("subject"))
            if not subject:
                continue
            l_date = _iso_date(item.get("day") or item.get("start") or day_date)
            if not l_date:
                continue
            days.add(l_date)
            t_start = _hm(item.get("start"))
            t_end = _hm(item.get("end"))
            time_str = f"{t_start}–{t_end}" if t_start and t_end else (t_start or "—")
            corps = _clean(item.get("corps"))
            aud = _clean(item.get("auditory"))
            links = item.get("links") if isinstance(item.get("links"), dict) else {}
            if links.get("remoteIrl") and not aud:
                room = "Онлайн"
            else:
                room = ", ".join(p for p in [corps, aud] if p)
            lessons.append({
                "date": l_date,
                "time": time_str,
                "subject": subject[:600],
                "type": _clean(item.get("type"))[:600],
                "room": room[:600],
                "teacher": _clean(item.get("teacher") or item.get("professor"))[:600],
            })

    seen: set[tuple[str, ...]] = set()
    unique_lessons: list[dict[str, Any]] = []
    for x in lessons:
        k = (x["date"], x["time"], x["subject"], x["room"], x["teacher"])
        if k not in seen:
            seen.add(k)
            unique_lessons.append(x)
    unique_lessons.sort(key=lambda x: (x["date"], x["time"], x["subject"]))
    return unique_lessons, sorted(days)


async def sync_msal_account(cookies_list: list[dict[str, Any]]) -> dict[str, Any]:
    """Fetch profile, rating, progress (all available semesters), and 4-week schedule."""
    if not cookies_list:
        return {"ok": False, "needsLogin": True, "error": "Кабинет МГЮА не подключён."}

    cookies = load_cookies(cookies_list)
    async with httpx.AsyncClient(headers=HEADERS, cookies=cookies, timeout=25.0, follow_redirects=True) as client:
        auth_r = await _authed_get(client, "/auth")
        if auth_r.status_code == 401:
            return {"ok": False, "needsLogin": True, "error": "Сессия МГЮА истекла. Войдите снова."}
        if auth_r.status_code >= 400:
            return {"ok": False, "needsLogin": False, "error": f"lk.msal.ru вернул ошибку {auth_r.status_code}"}

        user = auth_r.json() if auth_r.content else {}
        subrole = str(user.get("subrole") or "INSTITUTE").upper()
        cur_course = int(user.get("course") or 1)
        cur_sem = int(user.get("semester") or 1)

        profile: dict[str, str] = {}
        if user.get("name"):
            profile["name"] = _clean(user.get("name"))
        if user.get("group"):
            profile["group"] = _clean(user.get("group"))
        if user.get("course"):
            profile["course"] = _clean(user.get("course"))
        if user.get("speciality") or user.get("department"):
            profile["program"] = _clean(user.get("speciality") or user.get("department"))

        # 1. Fetch student info & progress index in parallel
        async def fetch_info():
            try:
                r = await _authed_get(client, "/student/info")
                return r.json() if r.status_code == 200 and r.content else None
            except Exception as e:
                logger.warning("student/info failed: %s", e)
                return None

        async def fetch_progress_index():
            try:
                r = await _authed_get(client, "/progress", params={"course": cur_course, "semester": cur_sem})
                if r.status_code != 200:
                    logger.warning("progress(%s,%s) returned %s", cur_course, cur_sem, r.status_code)
                    r = await _authed_get(client, "/progress", params={"course": cur_course, "semester": 1})
                return r.json() if r.status_code == 200 and r.content else None
            except Exception as e:
                logger.warning("progress index failed: %s", e)
                return None

        today_msk = datetime.now(MSK).date()
        monday = today_msk - timedelta(days=today_msk.weekday())

        async def fetch_schedule_week(week_offset: int):
            w_from = monday + timedelta(days=7 * week_offset)
            w_to = w_from + timedelta(days=6)
            week_days = [(w_from + timedelta(days=i)).isoformat() for i in range(7)]
            try:
                r = await _authed_get(client, "/schedule", params={"from": w_from.isoformat(), "to": w_to.isoformat()})
                if r.status_code == 200 and r.content:
                    return _parse_schedule(r.json()), week_days
                logger.warning("schedule(%s..%s) returned %s", w_from, w_to, r.status_code)
            except Exception as e:
                logger.warning("schedule(%s..%s) failed: %s", w_from, w_to, e)
            return ([], []), week_days

        info_res, prog_raw, *sched_results = await asyncio.gather(
            fetch_info(),
            fetch_progress_index(),
            fetch_schedule_week(-1),
            fetch_schedule_week(0),
            fetch_schedule_week(1),
            fetch_schedule_week(2),
        )

        if isinstance(info_res, dict):
            rating_val = info_res.get("reting") if info_res.get("reting") is not None else info_res.get("rating")
            if rating_val is not None and _num_str(rating_val):
                profile["rating"] = _num_str(rating_val)
            for src_k, dst_k in (("group", "group"), ("groupName", "group"), ("course", "course"), ("speciality", "program"), ("direction", "program"), ("department", "program")):
                if not profile.get(dst_k) and info_res.get(src_k):
                    profile[dst_k] = _clean(info_res.get(src_k))

        # 2. Fetch details for all semesters in parallel
        all_subjects: list[dict[str, Any]] = []
        all_admissions: list[dict[str, Any]] = []
        all_grades: list[dict[str, Any]] = []
        periods_map: dict[str, str] = {}
        now_iso = datetime.now(timezone.utc).isoformat()

        buckets: dict[tuple[int, int], list[dict[str, Any]]] = {}
        if isinstance(prog_raw, list):
            for entry in prog_raw:
                if not isinstance(entry, dict):
                    continue
                c_raw = entry.get("coures") if entry.get("coures") is not None else entry.get("course")
                s_raw = entry.get("semester")
                if c_raw is None or s_raw is None:
                    continue
                try:
                    c_num, s_num = int(c_raw), int(s_raw)
                except (TypeError, ValueError):
                    continue
                discs = entry.get("disciplines") if isinstance(entry.get("disciplines"), list) else []
                buckets[(c_num, s_num)] = discs

        ordered = sorted(buckets.keys(), reverse=True)[:6]

        async def fetch_sem_detail(c_num: int, s_num: int):
            try:
                r = await _authed_get(client, "/progress/details", params={"course": c_num, "semester": s_num})
                if r.status_code == 200 and r.content:
                    return c_num, s_num, r.json()
                logger.warning("progress/details(%s,%s) returned %s", c_num, s_num, r.status_code)
            except Exception as e:
                logger.warning("progress/details(%s,%s) failed: %s", c_num, s_num, e)
            return c_num, s_num, None

        if ordered:
            detail_results = await asyncio.gather(*(fetch_sem_detail(c, s) for c, s in ordered))
            for c_num, s_num, det_raw in detail_results:
                sem_data = _build_institute_semester(c_num, s_num, buckets[(c_num, s_num)], det_raw)
                if sem_data["subjects"]:
                    all_subjects.extend(sem_data["subjects"])
                    all_admissions.extend(sem_data["admissions"])
                    all_grades.extend(sem_data["grades"])
                    periods_map[sem_data["period"]] = now_iso

        # 3. Combine schedule weeks
        all_schedule: list[dict[str, Any]] = []
        all_coverage: set[str] = set()
        for (w_lessons, w_days), week_days in sched_results:
            all_schedule.extend(w_lessons)
            all_coverage.update(w_days)
            all_coverage.update(week_days)

        seen_sch: set[tuple[str, ...]] = set()
        unique_schedule: list[dict[str, Any]] = []
        for x in all_schedule:
            k = (x["date"], x["time"], x["subject"], x["room"], x["teacher"])
            if k not in seen_sch:
                seen_sch.add(k)
                unique_schedule.append(x)
        unique_schedule.sort(key=lambda x: (x["date"], x["time"], x["subject"]))

        new_cookies = serialize_cookies(client.cookies)
        campus_data = {
            "profile": profile,
            "subjects": all_subjects[:2900],
            "schedule": unique_schedule[:2900],
            "grades": all_grades[:2900],
            "admissions": all_admissions[:2900],
            "record": [],
            "documents": [],
        }
        status_parts = []
        if all_subjects:
            status_parts.append(f"{len(all_subjects)} дисц.")
        if unique_schedule:
            status_parts.append(f"{len(unique_schedule)} пар")
        if profile.get("rating"):
            status_parts.append(f"рейтинг {profile['rating']}")
        summary = "Обновлено: " + ", ".join(status_parts) + "." if status_parts else "Сессия активна, но данные пока пусты."

        return {
            "ok": True,
            "needsLogin": False,
            "subrole": subrole,
            "cookies": new_cookies,
            "syncedAt": now_iso,
            "summary": summary,
            "data": campus_data,
            "periods46": periods_map,
            "coverage46": sorted(all_coverage),
            "last45": {
                **({"progress": now_iso} if all_subjects else {}),
                **({"schedule": now_iso} if unique_schedule or all_coverage else {}),
                **({"rating": now_iso} if profile.get("rating") else {}),
            },
        }
