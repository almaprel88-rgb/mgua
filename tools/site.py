"""Build the GitHub Pages site and iPhone companion from the native UI."""
import hashlib
import json
from pathlib import Path
import tempfile

from PIL import Image
from build import ROOT, prepare

WEB = ROOT / "web"
OUT = ROOT / "docs"


def read(path):
    return path.read_text(encoding="utf-8")


def change(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Application template changed near {before!r}")
    return text.replace(before, after)


def build():
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        prepare(Path(tmp), read(ROOT / "VERSION").strip())
        html = read(Path(tmp) / "index.html")
        parser = read(Path(tmp) / "journal.js")

    html = change(html, "img-src data:; connect-src 'self' https://api.github.com;",
                  "img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self';")
    html = change(html, "</head>", read(WEB / "head.html") +
                  "<style>" + read(WEB / "site.css") + "</style></head>")
    html = change(html, '<button class="iconbtn theme-open"', read(WEB / "install.html") +
                  '<button class="iconbtn theme-open"')
    html = change(html, "const campusHost = window.MguaHost || window.chrome?.webview;",
                  "let campusHost = null;")
    html = change(html, "Локальное приложение", "Веб-версия")
    html = change(html, next(line for line in html.splitlines() if line.startswith("setTimeout(autoCheck42,")), "")
    html = change(html, "render();\nstartCampusSync();", read(WEB / "site.js") + "\nrender();")

    # Scriptable can render the complete app before GitHub Pages is reachable.
    # The app badge is already inline. Skip PWA resources in the embedded view.
    head = read(WEB / "head.html")
    embedded = change(html, head, head.partition("<link")[0])
    embedded = change(embedded, "if ('serviceWorker' in navigator) {", "if (false) {")
    companion = change(read(WEB / "iphone.js"), "/* embedded journal */", json.dumps(parser, ensure_ascii=False))
    companion = change(companion, "/* embedded application */", json.dumps(embedded, ensure_ascii=False))
    package = {"name": "MGUA", "icon": {"color": "purple", "glyph": "book"},
               "always_run_in_app": True, "script": companion, "share_sheet_inputs": []}

    files = {"index.html": html, "MGUA.scriptable": json.dumps(package, ensure_ascii=False),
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


if __name__ == "__main__":
    build()
