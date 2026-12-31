using System.Drawing;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Photino.NET;

namespace PakerEditor;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        // polecenia instalatora / pakietów
        // (w wersji ze Sklepu skojarzenie z PDF zapewnia manifest pakietu – nic nie zapisujemy w rejestrze)
        if (args.Length > 0 && args[0] == "--register") { if (!AppEnv.IsPackaged) Platform.RegisterFileType(); return; }
        if (args.Length > 0 && args[0] == "--unregister") { if (!AppEnv.IsPackaged) Platform.UnregisterFileType(); return; }

        // można podać kilka plików (np. zaznaczone w Eksploratorze) – pierwszy otwiera dokument, kolejne dołącza
        var files = args.Where(a => !a.StartsWith("--")).Select(f =>
        {
            if (f.StartsWith("file://", StringComparison.OrdinalIgnoreCase)) f = new Uri(f).LocalPath;
            return Path.GetFullPath(f);
        }).ToList();
        // Windows 10 bez składnika WebView2: najpierw go doinstaluj (inaczej okno znika zaraz po otwarciu)
        if (OperatingSystem.IsWindows() && !WebViewRuntime.Ensure()) return;
        PakerFolder.Init("Edytor PDF", "PDF Editor", k => AppSettings.GetString(k, ""), AppSettings.SetString);
        // praca zapamiętana przed aktualizacją: każde okno osobno; plik podany przy uruchomieniu ma własne okno
        (string, JsonObject)? kept = null;
        if (files.Count == 0) foreach (var d in Wznowienie.Waiting()) if ((kept = Wznowienie.Claim(d)) != null) break;
        if (args.Contains("--wznow")) { if (kept == null) return; }
        else foreach (var _ in Wznowienie.Waiting()) Platform.Start(Environment.ProcessPath!, "--wznow");
        new EditorWindow(files, kept).Run();
    }
}

/// <summary>Okno programu: Photino + wspólny interfejs z folderu web.</summary>
internal sealed class EditorWindow
{
    private readonly PhotinoWindow _win;
    private readonly LocalServer _server;
    private readonly Dictionary<string, MemoryStream> _blobs = new();
    private List<string> _startFiles;
    private bool _dirty;
    private bool _closeConfirmed;
    private (string, JsonObject)? _kept;

    public static string Version =>
        typeof(Program).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "0.0.0";

    public EditorWindow(List<string> startFiles, (string, JsonObject)? kept)
    {
        _startFiles = startFiles; _kept = kept;
        _server = new LocalServer(Path.Combine(AppContext.BaseDirectory, "web"), _prefs);
        var size = AppSettings.WindowSize;

        _win = new PhotinoWindow()
            .SetLogVerbosity(Environment.GetEnvironmentVariable("PAKER_DEVTOOLS") == "1" ? 2 : 0)
            .SetTitle("PDF Editor by Paker")
            .SetUseOsDefaultSize(false)
            .SetSize(new Size(size.w, size.h))
            .SetMinSize(420, 420)
            .Center()
            .SetMaximized(size.max)
            .SetContextMenuEnabled(true)
            .SetDevToolsEnabled(Environment.GetEnvironmentVariable("PAKER_DEVTOOLS") == "1")
            .SetTemporaryFilesPath(AppSettings.WebDataDir)
            .SetIconFile(Path.Combine(AppContext.BaseDirectory, OperatingSystem.IsWindows() ? "pakereditor.ico" : "pakereditor.png"))
            .RegisterWebMessageReceivedHandler((_, msg) => OnMessage(msg))
            .RegisterWindowClosingHandler((_, _) => OnClosing());
    }

    public void Run()
    {
        _win.Load(_server.BaseUrl + "index.html" + (_startFiles.Count > 0 || _kept != null ? "?open=1" : ""));
        _win.WaitForClose();
        Wznowienie.Stop();
        _server.Dispose();
    }

    private bool OnClosing()
    {
        try
        {
            var s = _win.Size;
            AppSettings.SaveWindow(s.Width, s.Height, _win.Maximized);
        }
        catch { }
        if (_dirty && !_closeConfirmed)
        {
            Send(new JsonObject { ["event"] = "requestClose" });
            return true; // nie zamykaj – strona zapyta o zapis
        }
        return false;
    }

    private readonly WebPrefs _prefs = new(Path.Combine(AppSettings.Dir, "interface.json"));
    private readonly RecoveryFiles _recovery = new(Path.Combine(AppSettings.Dir, "Recovery"));

    private void RecoveryMessage(JsonObject m, string cmd)
    {
        string request = (string?)m["request"] ?? "";
        var response = new JsonObject { ["event"] = "recoveryResult", ["request"] = request };
        try
        {
            string id = (string?)m["id"] ?? "";
            switch (cmd)
            {
                case "recoveryEnabled": response["enabled"] = _recovery.Enabled; break;
                case "recoverySetEnabled": response["enabled"] = _recovery.SetEnabled((bool?)m["value"] ?? false); break;
                case "recoveryList": response["records"] = _recovery.List(); break;
                case "recoveryPut": response["record"] = _recovery.Put(id, (string?)m["name"] ?? "", TakeBlob(m)); break;
                case "recoveryRemove": _recovery.Remove(id); break;
                case "recoveryGet":
                    var (meta, bytes) = _recovery.Get(id);
                    response["record"] = meta;
                    const int chunk = 512 * 1024;
                    for (int off = 0; off < bytes.Length; off += chunk)
                        Send(new JsonObject { ["event"] = "recoveryChunk", ["request"] = request,
                            ["data"] = Convert.ToBase64String(bytes, off, Math.Min(chunk, bytes.Length - off)) });
                    break;
                default: throw new IOException("recoveryUnavailable");
            }
        }
        catch (Exception ex)
        {
            response["error"] = ex.Message is "recoveryInvalid" or "recoveryTooLarge" or "recoveryFull" ? ex.Message : "recoveryUnavailable";
        }
        Send(response);
    }

    // ───────── aktualizacja otwartego programu (Wznowienie.cs) ─────────
    private TaskCompletionSource<bool>? _saving;
    private string? _savedDir;
    private readonly List<(string dir, JsonArray docs)> _restoring = new();

    private Task<bool> SaveWork()
    {
        var done = _saving = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        _win.Invoke(() => Send(new JsonObject { ["event"] = "wznowZapisz" }));
        return done.Task;
    }

    private void WorkState(JsonObject m)
    {
        var done = _saving; _saving = null;
        try
        {
            if (m["state"] is not JsonObject state) { done?.TrySetResult(false); return; }
            if (done == null) return; // odpowiedź po czasie
            if (state["docs"]!.AsArray().Count > 0)
                _savedDir = Wznowienie.Write(state.DeepClone().AsObject(), id => TakeBlob(new JsonObject { ["blob"] = id }));
            done.TrySetResult(true);
        }
        catch { done?.TrySetResult(false); }
    }

    private void CloseForUpdate()
    {
        _closeConfirmed = true;
        _win.Invoke(() => _win.Close());
        // otwarte okno systemowe (np. wybór pliku) potrafi zatrzymać zamykanie; praca jest już zapisana
        _ = Task.Run(async () => { await Task.Delay(4000); Wznowienie.Stop(); Environment.Exit(0); });
    }

    /// <summary>Oddaje stronie dokumenty zapamiętane przed aktualizacją. Kopia znika dopiero, gdy strona potwierdzi otwarcie.</summary>
    private void Restore((string dir, JsonObject state) kept)
    {
        var docs = kept.state["docs"]!.AsArray();
        int n = _restoring.Count;
        _restoring.Add((kept.dir, docs));
        var list = new JsonArray();
        foreach (var d in docs)
        {
            var o = d!.DeepClone().AsObject();
            string file = (string?)o["file"] is { } f ? Path.Combine(kept.dir, Path.GetFileName(f)) : (string?)o["path"] ?? "";
            o["url"] = File.Exists(file) ? _server.RegisterDocument(file) : null;
            list.Add(o);
        }
        Send(new JsonObject { ["event"] = "wznow", ["n"] = n, ["docs"] = list, ["active"] = (int?)kept.state["active"] ?? 0 });
    }

    private void Restored(int n, int doc)
    {
        var (dir, docs) = _restoring[n];
        docs[doc] = null;
        if (docs.All(d => d == null)) Wznowienie.Remove(dir);
    }

    private void Send(JsonObject msg) => _win.SendWebMessage(msg.ToJsonString());

    private void Error(string message) => Send(new JsonObject { ["event"] = "error", ["message"] = message });

    private void OnMessage(string raw)
    {
        JsonObject? m;
        try { m = JsonNode.Parse(raw) as JsonObject; } catch { return; }
        if (m == null) return;
        string cmd = (string?)m["cmd"] ?? "";
        try
        {
            switch (cmd)
            {
                case "pref": _prefs.Set((string?)m["key"] ?? "", (string?)m["value"]); break;
                case "recoveryEnabled":
                case "recoverySetEnabled":
                case "recoveryList":
                case "recoveryPut":
                case "recoveryRemove":
                case "recoveryGet": RecoveryMessage(m, cmd); break;
                case "wznowStan": WorkState(m); break;
                case "wznowGotowe": Restored((int)m["n"]!, (int)m["doc"]!); break;
                case "settings": Lang.Set((string?)m["lang"] ?? ""); break;
                case "ready": OnReady((bool?)m["autoUpdate"] ?? true); break;
                case "checkUpdate": _ = Updater.CheckAsync(Send, manual: true); break;
                case "updateInstall": _ = InstallUpdate(); break;
                case "updateCancel": Updater.Cancel(); break;
                case "blobChunk": AddChunk((string)m["id"]!, (string?)m["data"] ?? ""); break;
                case "open": _ = OpenDialog((bool?)m["add"] ?? false); break;
                case "openRecent": Open((string)m["path"]!, false); break;
                case "removeRecent": Recent.Remove((string)m["path"]!); SendRecent(); break;
                case "save": _ = Save(m); break;
                case "saveFiles": _ = SaveFiles(m); break;
                case "reader": OpenInReader(m); break;
                case "title": _win.SetTitle((string?)m["title"] ?? "PDF Editor by Paker"); break;
                case "dirty": _dirty = (bool?)m["value"] ?? false; break;
                case "pakerFolder": _ = SaveFolder(m); break;
                case "link": Platform.OpenUrl((string)m["url"]!); break;
                case "closeConfirmed": _closeConfirmed = true; _win.Close(); break;
            }
        }
        catch (Exception ex)
        {
            Error(ex.Message);
        }
    }

    private async Task InstallUpdate()
    {
        if (await Updater.InstallAsync(Send))
        {
            _closeConfirmed = true;
            _win.Close();
        }
    }

    private void OnReady(bool autoUpdate)
    {
        Send(new JsonObject
        {
            ["event"] = "info",
            ["platform"] = OperatingSystem.IsWindows() ? "windows" : OperatingSystem.IsMacOS() ? "macos" : "linux",
            ["version"] = Version,
            ["reader"] = Platform.ReaderPath() != null,
            ["recent"] = RecentJson(),
            ["repo"] = Updater.Repo,
            // wersję z Microsoft Store aktualizuje Sklep – bez własnego aktualizatora
            ["store"] = AppEnv.IsPackaged,
        });
        if (_kept is { } k) { Restore(k); _kept = null; }
        Wznowienie.Listen(SaveWork, () => { _saving = null; Wznowienie.Remove(_savedDir); _savedDir = null; }, CloseForUpdate);
        for (int i = 0; i < _startFiles.Count; i++) Open(_startFiles[i], i > 0);
        _startFiles = new();
        if (autoUpdate && !AppEnv.IsPackaged) _ = Updater.CheckAsync(Send, manual: false);
    }

    private JsonArray RecentJson()
    {
        var arr = new JsonArray();
        foreach (var p in Recent.List())
            arr.Add(new JsonObject { ["name"] = Path.GetFileName(p), ["path"] = p });
        return arr;
    }

    private void SendRecent() => Send(new JsonObject { ["event"] = "recent", ["recent"] = RecentJson() });

    private void Open(string path, bool add)
    {
        if (!File.Exists(path))
        {
            Recent.Remove(path);
            SendRecent();
            Error(Path.GetFileName(path) + ": nie znaleziono pliku / file not found");
            return;
        }
        if (path.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) Recent.Add(path);
        Send(new JsonObject
        {
            ["event"] = "load",
            ["name"] = Path.GetFileName(path),
            ["path"] = path,
            ["url"] = _server.RegisterDocument(path),
            ["add"] = add,
        });
        SendRecent();
    }

    private static readonly string[] ImagePatterns = { "*.jpg", "*.jpeg", "*.png", "*.gif", "*.bmp", "*.webp" };

    private async Task OpenDialog(bool add)
    {
        string dir = AppSettings.LastFolder;
        var filters = add
            ? new[]
            {
                (Lang.T("Pliki PDF i zdjęcia", "PDF files and pictures"), new[] { "*.pdf" }.Concat(ImagePatterns).ToArray()),
                (Lang.T("Pliki PDF", "PDF files"), new[] { "*.pdf" }),
                (Lang.T("Zdjęcia", "Pictures"), ImagePatterns),
                (Lang.T("Wszystkie pliki", "All files"), new[] { "*.*" }),
            }
            : new[] { (Lang.T("Pliki PDF", "PDF files"), new[] { "*.pdf" }), (Lang.T("Wszystkie pliki", "All files"), new[] { "*.*" }) };
        var files = await _win.ShowOpenFileAsync(add ? Lang.T("Dodaj pliki", "Add files") : Lang.T("Otwórz plik PDF", "Open PDF file"), dir, add, filters);
        if (files == null || files.Length == 0) return;
        AppSettings.LastFolder = Path.GetDirectoryName(files[0]) ?? dir;
        _win.Invoke(() => { foreach (var f in files) if (!string.IsNullOrEmpty(f)) Open(f, add); });
    }

    private void AddChunk(string id, string data)
    {
        if (!_blobs.TryGetValue(id, out var ms)) _blobs[id] = ms = new MemoryStream();
        if (data.Length > 0)
        {
            var bytes = Convert.FromBase64String(data);
            ms.Write(bytes);
        }
    }

    private byte[] TakeBlob(JsonObject m)
    {
        string id = (string?)m["blob"] ?? "";
        if (!_blobs.Remove(id, out var ms)) throw new InvalidOperationException("Brak danych pliku");
        return ms.ToArray();
    }

    /// <summary>Folder zapisu z okna ustawień: odczyt, zmiana, powrót do domyślnego i otwarcie.</summary>
    private async Task SaveFolder(JsonObject m)
    {
        string act = (string?)m["act"] ?? "";
        try
        {
            if (act == "pick")
            {
                var d = (await _win.ShowOpenFolderAsync(Lang.T("Folder zapisu", "Save folder"), PakerFolder.Ready(), false))?.FirstOrDefault();
                if (!string.IsNullOrEmpty(d)) PakerFolder.Choose(d);
            }
            else if (act == "reset") PakerFolder.Choose("");
            else if (act == "open") Platform.OpenFolder(PakerFolder.Ready());
        }
        catch (Exception ex) { _win.Invoke(() => Error(ex.Message)); }
        string dir = PakerFolder.Current; bool standard = PakerFolder.IsStandard; int id = (int?)m["id"] ?? 0;
        _win.Invoke(() => Send(new JsonObject { ["event"] = "pakerFolder", ["id"] = id, ["dir"] = dir, ["standard"] = standard }));
    }

    private async Task Save(JsonObject m)
    {
        byte[] data = TakeBlob(m);
        string name = (string?)m["name"] ?? "dokument.pdf";
        string? path = (string?)m["path"];
        bool saveAs = (bool?)m["saveAs"] ?? false;
        bool copy = (bool?)m["copy"] ?? false;
        if (copy && !string.IsNullOrEmpty(path)) path = Path.Combine(Path.GetDirectoryName(path)!, name);
        if (saveAs || string.IsNullOrEmpty(path))
        {
            string dir = !string.IsNullOrEmpty(path) ? Path.GetDirectoryName(path)! : PakerFolder.Ready();
            string suggested = Path.Combine(dir, copy ? name : (string.IsNullOrEmpty(path) ? name : Path.GetFileName(path)));
            path = await _win.ShowSaveFileAsync(Lang.T("Zapisz plik PDF", "Save PDF file"), suggested,
                new[] { (Lang.T("Pliki PDF", "PDF files"), new[] { "*.pdf" }) });
            if (string.IsNullOrEmpty(path))
            {
                _win.Invoke(() => Send(new JsonObject { ["event"] = "saveCancelled" }));
                return;
            }
            if (!path.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) path += ".pdf";
        }
        string final = path;
        try
        {
            // zapis przez plik tymczasowy – przy błędzie oryginał zostaje nietknięty
            string tmp = final + ".paker-tmp";
            await File.WriteAllBytesAsync(tmp, data);
            File.Move(tmp, final, overwrite: true);
            Recent.Add(final);
            _win.Invoke(() =>
            {
                Send(new JsonObject { ["event"] = "saved", ["name"] = Path.GetFileName(final), ["path"] = final, ["copy"] = copy });
                SendRecent();
            });
        }
        catch (Exception ex)
        {
            try { File.Delete(final + ".paker-tmp"); } catch { }
            _win.Invoke(() => Error(ex.Message));
        }
    }

    /// <summary>Kilka plików naraz (podział, obrazy) – pyta o folder i zapisuje je tam (bez nadpisywania istniejących).</summary>
    private async Task SaveFiles(JsonObject m)
    {
        var items = new List<(string name, byte[] data)>();
        foreach (var f in m["files"]?.AsArray() ?? new JsonArray())
        {
            if (f == null) continue;
            string id = (string?)f["blob"] ?? "";
            if (!_blobs.Remove(id, out var ms)) continue;
            items.Add((Path.GetFileName((string?)f["name"] ?? "plik"), ms.ToArray()));
        }
        var dirs = await _win.ShowOpenFolderAsync(Lang.T("Wybierz folder, w którym zapisać pliki", "Choose a folder for the files"), PakerFolder.Ready(), false);
        string? dir = dirs?.FirstOrDefault();
        if (string.IsNullOrEmpty(dir))
        {
            _win.Invoke(() => Send(new JsonObject { ["event"] = "saveCancelled" }));
            return;
        }
        try
        {
            foreach (var (name, data) in items)
            {
                string target = UniquePath(Path.Combine(dir, name));
                await File.WriteAllBytesAsync(target, data);
            }
            _win.Invoke(() => Send(new JsonObject { ["event"] = "savedFiles", ["count"] = items.Count, ["folder"] = dir }));
            Platform.OpenFolder(dir);
        }
        catch (Exception ex)
        {
            _win.Invoke(() => Error(ex.Message));
        }
    }

    private static string UniquePath(string path)
    {
        if (!File.Exists(path)) return path;
        string dir = Path.GetDirectoryName(path)!, stem = Path.GetFileNameWithoutExtension(path), ext = Path.GetExtension(path);
        for (int i = 2; ; i++)
        {
            string p = Path.Combine(dir, $"{stem} ({i}){ext}");
            if (!File.Exists(p)) return p;
        }
    }

    /// <summary>Otwiera dokument w „PDF Reader by Paker” (czytanie, podpis, formularze).</summary>
    private void OpenInReader(JsonObject m)
    {
        string? exe = Platform.ReaderPath();
        if (exe == null) return;
        string? path = (string?)m["path"];
        if (m["blob"] != null)
        {
            string dir = Path.Combine(Path.GetTempPath(), "PakerEditor");
            Directory.CreateDirectory(dir);
            path = Path.Combine(dir, Path.GetFileName((string?)m["name"] ?? "dokument.pdf"));
            File.WriteAllBytes(path, TakeBlob(m));
        }
        if (path != null) Platform.Start(exe, path);
    }
}
