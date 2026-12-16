"""Sync all built-in tickets and curated subject folders into server/materials_kb.json."""
from __future__ import annotations

import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
INDEX_HTML = ROOT / "app" / "index.html"
CATALOG_JSON = ROOT / "app" / "materials_catalog.json"
OUT_JSON = ROOT / "server" / "materials_kb.json"


def extract_history_tickets() -> tuple[list[dict], list[str]]:
    text = INDEX_HTML.read_text(encoding="utf-8")
    m_data = re.search(r"^const DATA=(\[.+?\]);\s*$", text, re.M)
    m_sec = re.search(r"^const SECTIONS=(\[.+?\]);\s*$", text, re.M)
    if not m_data:
        return [], []
    data = json.loads(m_data.group(1))
    sections: list[str] = []
    if m_sec:
        # SECTIONS uses single quotes in JS; normalize safely to JSON
        raw = m_sec.group(1).replace("'", '"')
        try:
            sections = json.loads(raw)
        except Exception:
            sections = []
    return data, sections


def sync_kb() -> int:
    history_data, history_sections = extract_history_tickets()
    catalog = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))

    entries: list[dict] = []
    for subj, info in (catalog.get("subjects") or {}).items():
        for folder in (info.get("folders") or []):
            fid = folder.get("id", "")
            ftitle = folder.get("title", "")
            ftype = folder.get("type", "tickets")
            if ftype == "tickets":
                if folder.get("legacyData"):
                    items = history_data
                    sections = history_sections
                else:
                    items = folder.get("items") or []
                    sections = folder.get("sections") or []
                for t in items:
                    sec_idx = t.get("section", 0)
                    sec_name = sections[sec_idx] if isinstance(sec_idx, int) and 0 <= sec_idx < len(sections) else ftitle
                    entries.append({
                        "kind": "ticket",
                        "subject": subj,
                        "folder": ftitle,
                        "folder_id": fid,
                        "ticket_id": t.get("id"),
                        "section": sec_name,
                        "title": f"{ftitle} · Билет № {t.get('id')}: {t.get('q', '')}",
                        "question": t.get("q", ""),
                        "body": t.get("a", ""),
                        "key_terms": t.get("keyTerms") or [],
                    })
            elif ftype == "notes":
                for it in (folder.get("items") or []):
                    entries.append({
                        "kind": "note",
                        "subject": subj,
                        "folder": ftitle,
                        "folder_id": fid,
                        "ticket_id": it.get("id"),
                        "section": ftitle,
                        "title": f"{ftitle} · {it.get('title', '')}",
                        "question": it.get("title", ""),
                        "body": it.get("content_md", ""),
                        "key_terms": it.get("tags") or [],
                    })

    OUT_JSON.write_text(json.dumps({"items": entries}, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n")
    return len(entries)


if __name__ == "__main__":
    n = sync_kb()
    print(f"Synced {n} KB items -> {OUT_JSON}")
