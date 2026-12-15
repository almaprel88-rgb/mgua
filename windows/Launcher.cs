using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal static class Launcher
{
    const string Repo = "almaprel88-rgb/mgua";
    const int MaxSize = 150 * 1024 * 1024;
    static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MGUA", "versions");
    static readonly Version Current = Assembly.GetExecutingAssembly().GetName().Version;

    public class Release { public string tag_name { get; set; } public bool draft { get; set; } public bool prerelease { get; set; } public Asset[] assets { get; set; } }
    public class Asset { public string name { get; set; } public string digest { get; set; } public string browser_download_url { get; set; } public long size { get; set; } }

    static string Folder(Version version) { return Path.Combine(Root, version.ToString(3)); }

    static Version ReadVersion(string path)
    {
        var f = FileVersionInfo.GetVersionInfo(path);
        return new Version(f.FileMajorPart, f.FileMinorPart, f.FileBuildPart, f.FilePrivatePart);
    }

    static HttpWebResponse Open(string url, int timeout)
    {
        var req = (HttpWebRequest)WebRequest.Create(url);
        req.UserAgent = "MGUA-Windows/" + Current.ToString(3);
        req.Timeout = timeout;
        req.ReadWriteTimeout = timeout;
        return (HttpWebResponse)req.GetResponse();
    }

    static void PublishFile(string temp, string dest)
    {
        try { File.Move(temp, dest); }
        catch (IOException) { if (!File.Exists(dest)) throw; }
    }

    static void FetchUpdate()
    {
        Release rel;
        using (var res = Open("https://api.github.com/repos/" + Repo + "/releases/latest", 4000))
        using (var reader = new StreamReader(res.GetResponseStream()))
            rel = new JavaScriptSerializer().Deserialize<Release>(reader.ReadToEnd());
        Version v;
        if (rel == null || rel.draft || rel.prerelease || rel.tag_name == null || !rel.tag_name.StartsWith("v") ||
            !Version.TryParse(rel.tag_name.Substring(1), out v) || v.Build < 0 || v.Revision >= 0 ||
            rel.tag_name != "v" + v.ToString(3)) return;
        v = new Version(v.Major, v.Minor, v.Build, 0);
        if (v <= Current || rel.assets == null) return;
        var dest = Path.Combine(Folder(v), "MGUA.exe");
        if (File.Exists(dest)) return;
        var asset = Array.Find(rel.assets, a => a.name == "IPPU.exe");
        var url = "https://github.com/" + Repo + "/releases/download/" + rel.tag_name + "/IPPU.exe";
        if (asset == null || asset.browser_download_url != url || asset.size < 1 || asset.size > MaxSize ||
            asset.digest == null || !asset.digest.StartsWith("sha256:")) return;
        Directory.CreateDirectory(Folder(v));
        var temp = Path.Combine(Folder(v), Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            using (var res = Open(url, 15000))
            using (var input = res.GetResponseStream())
            using (var output = File.Create(temp))
            {
                var buffer = new byte[81920]; int count;
                while ((count = input.Read(buffer, 0, buffer.Length)) > 0)
                {
                    if (output.Length + count > asset.size) throw new InvalidDataException();
                    output.Write(buffer, 0, count);
                }
                if (output.Length != asset.size) throw new EndOfStreamException();
            }
            using (var sha = SHA256.Create())
            using (var input = File.OpenRead(temp))
            {
                var hash = BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "").ToLowerInvariant();
                if (asset.digest != "sha256:" + hash || ReadVersion(temp) != v) throw new InvalidDataException();
            }
            PublishFile(temp, dest);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    static void StartApp()
    {
        string folder=Folder(Current);
        Directory.CreateDirectory(Path.Combine(folder,"app"));
        var assembly = Assembly.GetExecutingAssembly();
        foreach (var name in new[] {"index.html","journal.js","Campus.exe","Microsoft.Web.WebView2.Core.dll",
                                    "Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll","LICENSE.txt"})
        {
            var path = Path.Combine(folder,name=="index.html" ? @"app\index.html" : name);
            if (File.Exists(path)) continue;
            var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
            try {
                using (var src=assembly.GetManifestResourceStream(name))
                using (var dst=File.Create(temp)) src.CopyTo(dst);
                PublishFile(temp,path);
            } finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        Process.Start(new ProcessStartInfo(Path.Combine(folder,"Campus.exe")) {WorkingDirectory=folder});
    }

    [STAThread]
    static void Main(string[] args)
    {
        try
        {
            Directory.CreateDirectory(Root);
            if (Array.IndexOf(args, "--start-installed") < 0)
            {
                ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
                try { FetchUpdate(); } catch (Exception e) { Trace.WriteLine(e.Message); }
                string next = null; Version newest = Current;
                foreach (var dir in Directory.GetDirectories(Root))
                {
                    Version v;
                    var file = Path.Combine(dir, "MGUA.exe");
                    if (Version.TryParse(Path.GetFileName(dir), out v) && File.Exists(file) && ReadVersion(file) > newest)
                    { newest = ReadVersion(file); next = file; }
                }
                if (next != null) { Process.Start(next, "--start-installed"); return; }
            }
            StartApp();
        }
        catch (Exception e) { MessageBox.Show(e.Message, "МГЮА", MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }
}