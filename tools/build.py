"""Build Windows and Android releases using the verified 5.2 native runtimes."""
import argparse
import base64
import gzip
import hashlib

import os
from pathlib import Path
import re
import shutil
import subprocess
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".build"
BASE_HASH = {
    "exe": "3971757f55ed4f38c13c709d7d2bc345233c5bfbf1aff562694ad5ea2dfb4f8b",
    "apk": "18882ae37db08cdf17fc59e5311126db5ce36dcbaae7ffd02a98b116aaee1357",
}
URL = "https://github.com/almaprel88-rgb/mgua/releases/download/v5.2.0/IPPU."

def run(*args):
    subprocess.run([str(x) for x in args], check=True)

def base(ext):
    path = CACHE / ("base." + ext)
    if not path.exists():
        with urllib.request.urlopen(URL + ext, timeout=40) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != BASE_HASH[ext]:
            raise ValueError("Unexpected base runtime digest")
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != BASE_HASH[ext]:
        raise ValueError(f"Unexpected digest for {path}")
    return path

def windows(out, version, html, original):
    runtime = base("exe").read_bytes()
    if runtime.count(original) != 1:
        raise ValueError("Cannot locate the original UI in the verified Windows runtime")
    # Remove only whole-line comments known to appear in the baseline JavaScript.
    comments = re.findall(rb"(?m)^[ \t]*//[^\r\n]*\r?$", original)
    page = html
    for comment in comments:
        page = page.replace(b"\n" + comment + b"\n", b"\n")
    if len(page) > len(original):
        payload = base64.b64encode(gzip.compress(html, mtime=0)).decode("ascii")
        page = ("""<!doctype html><html><head><meta charset="utf-8"></head><body><script>
        (async()=>{const a=Uint8Array.from(atob('%s'),c=>c.charCodeAt(0));
        const s=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'));
        const h=await new Response(s).text();document.open();document.write(h);document.close()})()
        .catch(()=>document.body.textContent='Обновите браузер для запуска МГЮА.');
        </script></body></html>""" % payload).encode()
    if len(page) > len(original):
        raise ValueError("The compressed interface exceeds the legacy Windows host capacity")
    host = out / "student.exe"
    host.write_bytes(runtime.replace(original, page.ljust(len(original), b" ")))
    info = out / "Version.cs"
    info.write_text(f'[assembly:System.Reflection.AssemblyVersion("{version}.0")]\n'
                    f'[assembly:System.Reflection.AssemblyFileVersion("{version}.0")]\n',encoding="utf-8")
    csc = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    run(csc, "/nologo", "/target:winexe", "/codepage:65001", "/optimize+",
        "/reference:System.Web.Extensions.dll", "/reference:System.Windows.Forms.dll",
        f"/out:{out / 'IPPU.exe'}", f"/resource:{host},StudentRuntime", info, ROOT/"windows/Launcher.cs")

def android(out, version, html):
    sdk = Path(os.environ["ANDROID_SDK_ROOT"])
    java = Path(os.environ["JAVA_HOME"]) / "bin"
    bt = sdk / "build-tools/34.0.0"
    jar = sdk / "platforms/android-34/android.jar"
    stage = out / "android"
    for name in ("res/drawable", "assets", "classes", "dex"):
        (stage / name).mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(base("apk")) as archive:
        (stage/"res/drawable/icon.png").write_bytes(archive.read("res/drawable/icon.png"))
        original_dex = archive.read("classes.dex")
    (stage/"assets/index.html").write_bytes(html)
    major, minor, patch = map(int, version.split("."))
    code = major*10000 + minor*100 + patch
    # Legacy libraries on Windows require ASCII working paths for aapt/zipalign.
    import tempfile
    with tempfile.TemporaryDirectory(prefix="mgua-build-") as temp:
        tmp = Path(temp)
        shutil.copytree(stage/"res", tmp/"res")
        shutil.copytree(stage/"assets", tmp/"assets")
        shutil.copyfile(ROOT/"android/AndroidManifest.xml", tmp/"AndroidManifest.xml")
        raw = tmp/"raw.apk"
        run(bt/"aapt.exe", "package", "-f", "-M", tmp/"AndroidManifest.xml", "-S",tmp/"res",
            "-A",tmp/"assets", "-I",jar, "--min-sdk-version","23","--target-sdk-version","28",
            "--version-code",code,"--version-name",version,"-F",raw)
        run(java/"javac.exe","-encoding","UTF-8","--release","8","-classpath",jar,
            "-d",stage/"classes",ROOT/"android/Updates.java")
        run(bt/"d8.bat","--release","--min-api","23","--lib",jar,"--output",stage/"dex",
            *sorted((stage/"classes").rglob("*.class")))
        with zipfile.ZipFile(raw,"a",compression=zipfile.ZIP_DEFLATED) as apk:
            apk.writestr("classes.dex",original_dex)
            apk.write(stage/"dex/classes.dex","classes2.dex")
        run(bt/"zipalign.exe","-f","4",raw,tmp/"aligned.apk")
        run(bt/"apksigner.bat","sign","--ks",os.environ["MGUA_KEYSTORE"],"--ks-key-alias","mgua",
            "--ks-pass","env:MGUA_SIGN_PASSWORD","--key-pass","env:MGUA_SIGN_PASSWORD",
            "--out",tmp/"IPPU.apk",tmp/"aligned.apk")
        run(bt/"apksigner.bat","verify","--verbose",tmp/"IPPU.apk")
        shutil.copyfile(tmp/"IPPU.apk",out/"IPPU.apk")

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--version",default=(ROOT/"VERSION").read_text().strip())
    args=p.parse_args()
    if not re.fullmatch(r"(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)",args.version):
        p.error("Expected major.minor.patch")
    out=CACHE/args.version
    out.mkdir(parents=True,exist_ok=True)
    source=(ROOT/"app/index.html").read_text(encoding="utf-8")
    source=re.sub(r"IPPU_VERSION='[^']+'","IPPU_VERSION='"+args.version+"'",source,count=1)
    source=source.replace("Student Edition 5.3","Student Edition "+args.version)
    source=source.replace("ВЕРСИЯ 5.3","ВЕРСИЯ "+args.version)
    with zipfile.ZipFile(base("apk")) as archive:
        original=archive.read("assets/index.html")
    html=source.encode()
    windows(out,args.version,html,original)
    android(out,args.version,html)
