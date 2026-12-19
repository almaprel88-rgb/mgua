"""Build the GitHub Pages site and iPhone companion from the native UI."""
import hashlib
from html import escape
import json
from pathlib import Path
import tempfile

from PIL import Image
from build import ROOT, prepare
from sync_kb import sync_kb

WEB = ROOT / "web"
OUT = ROOT / "docs"


def read(path):
    return path.read_text(encoding="utf-8")


def change(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Application template changed near {before!r}")
    return text.replace(before, after)


def js_text(source):
    # Avoid unmanageably long lines when Scriptable opens the editor on import.
    chunks = (source[i:i+112] for i in range(0, len(source), 112))
    return "[\n    " + ",\n    ".join(json.dumps(s, ensure_ascii=False) for s in chunks) + "\n  ].join('')"


def package(name, source):
    return json.dumps({"name": name, "icon": {"color": "purple", "glyph": "book"},
                       "always_run_in_app": True, "script": source, "share_sheet_inputs": []},
                      ensure_ascii=False)


def build():
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        prepare(Path(tmp), read(ROOT / "VERSION").strip())
        html = read(Path(tmp) / "index.html")
        parser = read(Path(tmp) / "journal.js")

    # Keep navigation outside the mobile scroll container, including in standalone Safari.
    html = change(html, "<body><header>", '<body><div class="web-shell"><div id="web-content"><header>')
    html = change(html, '</main><nav id="nav"></nav>',
                  '</main></div><nav id="nav" aria-label="Основное меню"></nav></div>')
    html = change(html, "window.scrollTo(0,0)", "window.scrollTo(0,0);$('web-content').scrollTop=0")
    html = change(html, "</head>", read(WEB / "head.html") +
                  "<style>" + read(WEB / "site.css") + "</style></head>")
    html = change(html, '<button class="iconbtn theme-open"', read(WEB / "install.html") +
                  '<button class="iconbtn theme-open"')
    html = change(html, "Локальное приложение", "Серверная версия")
    html = change(html, next(line for line in html.splitlines() if line.startswith("setTimeout(autoCheck42,")), "")
    html = change(html, "render();\nstartCampusSync();", read(WEB / "site.js") + "\nrender();\nstartCampusSync();")

    files = {"index.html": html,
             "manifest.webmanifest": read(WEB / "manifest.webmanifest"), ".nojekyll": ""}
    for name, content in files.items():
        (OUT / name).write_text(content, encoding="utf-8", newline="\n")
    with Image.open(ROOT / "app/icon.png") as source:
        for size in (180, 192, 512):
            name = f"icon-{size}.png"
            source.convert("RGB").resize((size, size), Image.Resampling.LANCZOS).save(OUT / name)
            files[name] = None

    sw = read(WEB / "sw.js")
    digest = hashlib.sha256(sw.encode())
    for name in files:
        digest.update(name.encode())
        digest.update((OUT / name).read_bytes())
    sw = change(sw, "__VERSION__", digest.hexdigest()[:16])
    sw = change(sw, "/* assets */", json.dumps(["./" + n for n in files if not n.startswith(".")]))
    (OUT / "sw.js").write_text(sw, encoding="utf-8", newline="\n")
    sync_kb()


if __name__ == "__main__":
    build()
