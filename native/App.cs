using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Kadr
{
    internal sealed class Request
    {
        public int id { get; set; }
        public string action { get; set; }
        public long time { get; set; }
        public int side { get; set; }
    }

    internal sealed class App : Form
    {
        const string Home = "https://kadr.invalid/";
        static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
        static readonly string Profile = Path.Combine(Path.GetTempPath(), "Kadr-" + Guid.NewGuid().ToString("N"));
        readonly WebView2 view = new WebView2();
        readonly Decoder decoder = new Decoder(Path.Combine(Root, "ffmpeg.exe"));
        readonly Dictionary<int, CancellationTokenSource> jobs = new Dictionary<int, CancellationTokenSource>();
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 150000000 };
        bool closing;
        static readonly string LanguageFile = Path.Combine(Root, "language.txt");
        static readonly bool SelfTest = Array.IndexOf(Environment.GetCommandLineArgs(), "--self-test") >= 0;

        static string ReadLanguage()
        {
            try {
                string code = File.ReadAllText(LanguageFile).Trim();
                if (code == "ru" || code == "en" || code == "es") return code;
            } catch (IOException) { } catch (UnauthorizedAccessException) { }
            return "";
        }

        async void CheckWindow(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            try {
                var ready = await view.CoreWebView2.ExecuteScriptAsync(
                    "Boolean(document.getElementById('choose') && window.chrome.webview.postMessageWithAdditionalObjects)");
                Environment.ExitCode = ready == "true" ? 0 : 1;
            } catch { Environment.ExitCode = 1; }
            Close();
        }

        [STAThread]
        static void Main()
        {
            if (SelfTest) Environment.ExitCode = 1;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var app = new App()) Application.Run(app);
            for (int i = 0; i < 20 && Directory.Exists(Profile); i++) {
                try { Directory.Delete(Profile, true); } catch { Thread.Sleep(125); }
            }
        }

        App()
        {
            Text = "Kadr 4";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(19, 20, 23);
            MinimumSize = new Size(740, 540);
            var area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(area.Width, 1350), Math.Min(area.Height, 930));
            view.Dock = DockStyle.Fill;
            view.DefaultBackgroundColor = BackColor;
            view.CreationProperties = new CoreWebView2CreationProperties {
                UserDataFolder = Profile, IsInPrivateModeEnabled = true,
                AdditionalBrowserArguments = "--disable-extensions --disable-background-networking --disable-sync --disable-component-update --disable-breakpad --no-first-run"
            };
            Controls.Add(view);
            Shown += Start;
            FormClosing += (s, e) => {
                closing = true;
                foreach (var job in new List<CancellationTokenSource>(jobs.Values)) job.Cancel();
            };
        }

        async void Start(object sender, EventArgs args)
        {
            try {
                await view.EnsureCoreWebView2Async();
                if (closing) return;
                var core = view.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.NavigationStarting += (s,e) => e.Cancel = e.Uri != Home;
                core.NewWindowRequested += (s,e) => e.Handled = true;
                core.PermissionRequested += (s,e) => e.State = CoreWebView2PermissionState.Deny;
                core.AddWebResourceRequestedFilter("https://*", CoreWebView2WebResourceContext.All);
                core.AddWebResourceRequestedFilter("http://*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested += Resource;
                core.WebMessageReceived += Message;
                core.DownloadStarting += Save;
                await core.AddScriptToExecuteOnDocumentCreatedAsync(
                    "window.kadrLanguage=" + json.Serialize(ReadLanguage()) + ";");
                if (SelfTest) core.NavigationCompleted += CheckWindow;
                core.Navigate(Home);
            } catch (Exception ex) {
                if (closing) return;
                if (SelfTest) { Close(); return; }
                MessageBox.Show("Kadr requires Microsoft Edge WebView2 Runtime (x64).\n" +
                    "Keep all application files together.\n\n" + ex.Message, "Kadr", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }

        void Resource(object sender, CoreWebView2WebResourceRequestedEventArgs e)
        {
            var env = view.CoreWebView2.Environment;
            string file, type;
            switch (e.Request.Uri) {
                case Home: file = "Kadr.html"; type = "text/html"; break;
                case Home + "app.js": file = "app.js"; type = "text/javascript"; break;
                case Home + "styles.css": file = "styles.css"; type = "text/css"; break;
                case Home + "film.svg": file = "film.svg"; type = "image/svg+xml"; break;
                default:
                    e.Response = env.CreateWebResourceResponse(null, 403, "Blocked", "");
                    return;
            }
            var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(file);
            e.Response = env.CreateWebResourceResponse(stream, 200, "OK",
                "Content-Type: " + type + "; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
        }

        void Save(object sender, CoreWebView2DownloadStartingEventArgs e)
        {
            e.Handled = true;
            e.Cancel = true;
            string name = Path.GetFileName(e.ResultFilePath);
            if (!e.DownloadOperation.Uri.StartsWith("blob:" + Home, StringComparison.Ordinal) ||
                !Regex.IsMatch(name, @"^(kadr|grid_\d+|frame_\d+)( \(\d+\))?\.(png|jpg|gif|zip)$")) return;
            var deferral = e.GetDeferral();
            BeginInvoke(new Action(() => {
                try {
                    string ext = Path.GetExtension(name).Substring(1);
                    using (var dialog = new SaveFileDialog { FileName = name, DefaultExt = ext,
                        RestoreDirectory = true, Filter = ext.ToUpperInvariant() + "|*." + ext }) {
                        if (dialog.ShowDialog(this) != DialogResult.OK ||
                            !Path.GetExtension(dialog.FileName).Equals("." + ext, StringComparison.OrdinalIgnoreCase)) return;
                        e.ResultFilePath = dialog.FileName;
                        e.Cancel = false;
                    }
                } finally { deferral.Complete(); }
            }));
        }

        void Post(object message)
        {
            if (!closing) view.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));
        }

        async void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (closing || e.Source != Home) return;
            var request = json.Deserialize<Request>(e.WebMessageAsJson);
            int id = request.id;
            if (request.action == "ru" || request.action == "en" || request.action == "es") {
                try { File.WriteAllText(LanguageFile, request.action); }
                catch (IOException) { } catch (UnauthorizedAccessException) { }
                return;
            }
            if (request.action == "cancel") {
                if (jobs.TryGetValue(id, out var job)) job.Cancel();
                return;
            }
            if (jobs.ContainsKey(id)) return;
            using (var cts = new CancellationTokenSource()) {
                jobs.Add(id, cts);
                try {
                    var file = e.AdditionalObjects[0] as CoreWebView2File;
                    string path = file.Path;
                    if (path.StartsWith(@"\\") || new DriveInfo(Path.GetPathRoot(path)).DriveType == DriveType.Network)
                        throw new InvalidDataException();
                    var token = cts.Token;
                    if (request.action != "play") cts.CancelAfter(TimeSpan.FromMinutes(2));
                    switch (request.action) {
                        case "probe":
                            var duration = await decoder.Duration(path, token);
                            Post(new { id, duration });
                            break;
                        case "frame":
                            var bytes = await decoder.Frame(path, request.time, request.side, token);
                            Post(new { id, png = Convert.ToBase64String(bytes) });
                            break;
                        case "play":
                            var ui = SynchronizationContext.Current;
                            await decoder.Play(path, request.time, (jpg, time) => {
                                var sent = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                                ui.Post(_ => {
                                    try { if (!token.IsCancellationRequested) Post(new { id, jpg, time }); }
                                    finally { sent.TrySetResult(true); }
                                }, null);
                                return sent.Task;
                            }, token);
                            Post(new { id, done = true });
                            break;
                        default: throw new InvalidDataException();
                    }
                } catch (Exception) {
                    Post(new { id, error = File.Exists(Path.Combine(Root, "ffmpeg.exe")) ? "decode" : "missing" });
                } finally { jobs.Remove(id); }
            }
        }
    }
}
