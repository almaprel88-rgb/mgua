using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

internal sealed class Campus : Form
{
    const string PortalOrigin = "https://lk.msal.ru/";
    const string Page = "https://mgua.local/index.html";
    readonly WebView2 app = new WebView2 { Dock = DockStyle.Fill };
    readonly WebView2 portal = new WebView2 { Dock = DockStyle.Fill };
    readonly WebView2 timetable = new WebView2 { Dock = DockStyle.Fill, Visible = false };
    readonly Panel login = new Panel { Dock = DockStyle.Fill, Visible = false };
    readonly string parser;
    readonly string folder;

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Campus(AppDomain.CurrentDomain.BaseDirectory));
    }
    public Campus(string path)
    {
        folder = path;
        parser = File.ReadAllText(Path.Combine(path,"journal.js"));
        Text = "МГЮА";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1100, 780);
        MinimumSize = new Size(420,520);
        var back = new Button { Dock=DockStyle.Top, Height=42, Text="‹  Вернуться в МГЮА" };
        back.Click += (sender,e) => {
            login.Hide();
            app.CoreWebView2.ExecuteScriptAsync("window.campusClosed()");
        };
        login.Controls.Add(portal);
        login.Controls.Add(back);
        Controls.Add(timetable);
        Controls.Add(app);
        Controls.Add(login);
        login.BringToFront();
        Shown += Initialize;
    }
    async void Initialize(object sender, EventArgs e)
    {
        try {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MGUA","WebView");
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            await app.EnsureCoreWebView2Async(env);
            await System.Threading.Tasks.Task.WhenAll(
                portal.EnsureCoreWebView2Async(env), timetable.EnsureCoreWebView2Async(env));
            timetable.CoreWebView2.Settings.IsWebMessageEnabled = false;
            timetable.CoreWebView2.NewWindowRequested += (s,a) => a.Handled = true;
            timetable.CoreWebView2.NavigationStarting += (s,a) => {
                a.Cancel = !a.Uri.StartsWith("https://") && a.Uri != "about:blank";
            };
            portal.CoreWebView2.Settings.IsWebMessageEnabled = false;
            portal.CoreWebView2.NavigationStarting += (s,a) => {
                a.Cancel = !a.Uri.StartsWith("https://") && a.Uri != "about:blank";
            };
            portal.CoreWebView2.NewWindowRequested += (s,a) => {
                a.Handled=true;
                if (login.Visible && a.Uri.StartsWith("https://")) portal.CoreWebView2.Navigate(a.Uri);
            };
            app.CoreWebView2.SetVirtualHostNameToFolderMapping("mgua.local",Path.Combine(folder,"app"),CoreWebView2HostResourceAccessKind.Deny);
            app.CoreWebView2.NavigationStarting += (s,a) => { a.Cancel = a.Uri != Page; };
            app.CoreWebView2.NewWindowRequested += (s,a) => {
                a.Handled=true;
                if (a.Uri.StartsWith(PortalOrigin) || a.Uri.StartsWith("https://github.com/"))
                    Process.Start(new ProcessStartInfo(a.Uri) { UseShellExecute=true });
            };
            app.CoreWebView2.WebMessageReceived += Command;
            app.CoreWebView2.Navigate(Page);
        } catch (Exception error) { if (!IsDisposed) { MessageBox.Show(error.Message,"МГЮА"); Close(); } }
    }
    async void Command(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Page || IsDisposed) return;
        var action = e.TryGetWebMessageAsString();
        var remote = portal.CoreWebView2;
        try {
            switch (action) {
                case "info":
                    timetable.CoreWebView2.Navigate(PortalOrigin+"info");
                    break;
                case "parallel":
                    timetable.CoreWebView2.Navigate(PortalOrigin+"schedule");
                    break;
                case "login":
                    login.Show();
                    remote.Navigate(PortalOrigin+"progress");
                    break;
                case "progress": case "schedule": case "profile":
                    login.Hide();
                    remote.Navigate(PortalOrigin+(action=="profile" ? "info" : action));
                    break;
                case "hide": case "close":
                    login.Hide();
                    if (action=="close") {
                        remote.Navigate("about:blank");
                        timetable.CoreWebView2.Navigate("about:blank");
                    }
                    break;
                default:
                    int id;
                    if (action.StartsWith("timetable:")) remote = timetable.CoreWebView2;
                    else if (!action.StartsWith("read:")) return;
                    if (!int.TryParse(action.Substring(action.IndexOf(':')+1),out id)) return;
                    var result = remote.Source.StartsWith(PortalOrigin)
                        ? await remote.ExecuteScriptAsync(parser)
                        : "\"{\\\"kind\\\":\\\"login\\\"}\"";
                    if (!IsDisposed) await app.CoreWebView2.ExecuteScriptAsync("window.campusResult("+id+","+result+")");
                    break;
            }
        } catch (Exception error) { Trace.WriteLine(error.Message); }
    }
}
