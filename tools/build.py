"""Build the standalone Windows and Android packages."""
import argparse
import base64
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".build"
WEBVIEW_URL = ("https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/"
               "1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg")
WEBVIEW_HASH = "ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74"

def run(*args):
    subprocess.run([str(x) for x in args], check=True)

def webview(out):
    package = CACHE / "webview.zip"
    if not package.exists() or hashlib.sha256(package.read_bytes()).hexdigest() != WEBVIEW_HASH:
        with urllib.request.urlopen(WEBVIEW_URL, timeout=90) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != WEBVIEW_HASH:
            raise ValueError("Unexpected WebView2 digest")
        package.write_bytes(data)
    with zipfile.ZipFile(package) as archive:
        for name in ("lib/net462/Microsoft.Web.WebView2.Core.dll",
                     "lib/net462/Microsoft.Web.WebView2.WinForms.dll",
                     "runtimes/win-x64/native/WebView2Loader.dll","LICENSE.txt"):
            (out / Path(name).name).write_bytes(archive.read(name))

def windows(out, version):
    webview(out)
    info = out / "Version.cs"
    info.write_text(f'[assembly:System.Reflection.AssemblyVersion("{version}.0")]\n'
                    f'[assembly:System.Reflection.AssemblyFileVersion("{version}.0")]\n',encoding="utf-8")
    csc = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    flags = ["/nologo", "/target:winexe", "/codepage:65001", "/optimize+", "/platform:x64",
             "/reference:System.Windows.Forms.dll", f"/win32icon:{out/'mgua.ico'}"]
    libs = ["Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll"]
    run(csc,*flags,"/reference:System.Drawing.dll",*(f"/reference:{out/lib}" for lib in libs),
        f"/out:{out/'Campus.exe'}",info,ROOT/"windows/Campus.cs")
    files = ["index.html","journal.js","Campus.exe",*libs,"WebView2Loader.dll","LICENSE.txt"]
    run(csc,*flags,"/reference:System.Web.Extensions.dll",f"/out:{out/'IPPU.exe'}",
        *(f"/resource:{out/name},{name}" for name in files),info,ROOT/"windows/Launcher.cs")

def android(out, version):
    sdk = Path(os.environ["ANDROID_SDK_ROOT"])
    java = Path(os.environ["JAVA_HOME"]) / "bin"
    bt = sdk / "build-tools/34.0.0"
    jar = sdk / "platforms/android-34/android.jar"
    major, minor, patch = map(int, version.split("."))
    code = major*10000 + minor*100 + patch
    with tempfile.TemporaryDirectory(prefix="mgua-build-") as temp:
        tmp = Path(temp)
        for name in ("res/drawable","assets","classes","dex"):
            (tmp/name).mkdir(parents=True)
        for name in ("index.html","journal.js"):
            shutil.copyfile(out/name,tmp/"assets"/name)
        shutil.copyfile(out/"icon.png",tmp/"res/drawable/icon.png")
        shutil.copyfile(ROOT/"android/AndroidManifest.xml",tmp/"AndroidManifest.xml")
        raw = tmp/"raw.apk"
        run(bt/"aapt.exe","package","-f","-M",tmp/"AndroidManifest.xml","-S",tmp/"res",
            "-A",tmp/"assets","-I",jar,"--min-sdk-version","23","--target-sdk-version","28",
            "--version-code",code,"--version-name",version,"-F",raw)
        run(java/"javac.exe","-encoding","UTF-8","--release","8","-classpath",jar,
            "-d",tmp/"classes",*sorted((ROOT/"android").glob("*.java")))
        run(bt/"d8.bat","--release","--min-api","23","--lib",jar,"--output",tmp/"dex",
            *sorted((tmp/"classes").rglob("*.class")))
        with zipfile.ZipFile(raw,"a",compression=zipfile.ZIP_DEFLATED) as apk:
            apk.write(tmp/"dex/classes.dex","classes.dex")
        run(bt/"zipalign.exe","-f","4",raw,tmp/"aligned.apk")
        run(bt/"apksigner.bat","sign","--ks",os.environ["MGUA_KEYSTORE"],"--ks-key-alias","mgua",
            "--ks-pass","env:MGUA_SIGN_PASSWORD","--key-pass","env:MGUA_SIGN_PASSWORD",
            "--out",tmp/"IPPU.apk",tmp/"aligned.apk")
        run(bt/"apksigner.bat","verify","--verbose",tmp/"IPPU.apk")
        shutil.copyfile(tmp/"IPPU.apk",out/"IPPU.apk")

def prepare(out, version):
    with Image.open(ROOT/"app/icon.png") as icon:
        icon.save(out/"mgua.ico",sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
        icon.resize((256,256),Image.Resampling.LANCZOS).save(out/"icon.png")
        icon.thumbnail((96,96),Image.Resampling.LANCZOS)
        icon.save(out/"badge.png")
    source=(ROOT/"app/index.html").read_text(encoding="utf-8")
    source=source.replace("{{ICON}}",base64.b64encode((out/"badge.png").read_bytes()).decode("ascii"))
    for name in ("sync.js","grades.js","grades.css","planner.js","planner.css","redesign.css","subjects.css","redesign.js","ai_ui.js","subjects.js","materials_catalog.json"):
        source=source.replace("/* "+name+" */",(ROOT/"app"/name).read_text(encoding="utf-8"))
    (out/"index.html").write_text(source.replace("{{VERSION}}",version),encoding="utf-8")
    shutil.copyfile(ROOT/"app/journal.js",out/"journal.js")

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--version",default=(ROOT/"VERSION").read_text().strip())
    args=p.parse_args()
    if not re.fullmatch(r"(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)",args.version):
        p.error("Expected major.minor.patch")
    out=CACHE/args.version
    out.mkdir(parents=True,exist_ok=True)
    prepare(out,args.version)
    windows(out,args.version)
    android(out,args.version)
