using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

internal sealed class Campus : Form
{
    const string Page = "https://mgua.local/index.html";
    readonly WebView2 app = new WebView2 { Dock = DockStyle.Fill };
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
        Text = "МГЮА";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1100, 780);
        MinimumSize = new Size(420, 520);
        Controls.Add(app);
        Shown += Initialize;
    }

    async void Initialize(object sender, EventArgs e)
    {
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MGUA", "WebView");
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            await app.EnsureCoreWebView2Async(env);
            app.CoreWebView2.SetVirtualHostNameToFolderMapping("mgua.local", Path.Combine(folder, "app"), CoreWebView2HostResourceAccessKind.Deny);
            app.CoreWebView2.NavigationStarting += (s, a) => { a.Cancel = a.Uri != Page; };
            app.CoreWebView2.NewWindowRequested += (s, a) =>
            {
                a.Handled = true;
                if (a.Uri.StartsWith("https://"))
                    Process.Start(new ProcessStartInfo(a.Uri) { UseShellExecute = true });
            };
            app.CoreWebView2.Navigate(Page);
        }
        catch (Exception error)
        {
            if (!IsDisposed) { MessageBox.Show(error.Message, "МГЮА"); Close(); }
        }
    }
}
