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
            await portal.EnsureCoreWebView2Async(env);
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
                case "login":
                    login.Show();
                    remote.Navigate(PortalOrigin+"progress");
                    break;
                case "progress": case "schedule":
                    login.Hide();
                    remote.Navigate(PortalOrigin+action);
                    break;
                case "hide": case "close":
                    login.Hide();
                    if (action=="close") remote.Navigate("about:blank");
                    break;
                default:
                    int id;
                    if (!action.StartsWith("read:") || !int.TryParse(action.Substring(5),out id)) return;
                    var result = remote.Source.StartsWith(PortalOrigin)
                        ? await remote.ExecuteScriptAsync(parser)
                        : "\"{\\\"kind\\\":\\\"login\\\"}\"";
                    if (!IsDisposed) await app.CoreWebView2.ExecuteScriptAsync("window.campusResult("+id+","+result+")");
                    break;
            }
        } catch (Exception error) { Trace.WriteLine(error.Message); }
    }
}
