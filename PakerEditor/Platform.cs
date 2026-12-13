using System.Diagnostics;
using System.Globalization;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Win32;

namespace PakerEditor;

/// <summary>Rzeczy zależne od systemu: linki, „Otwórz za pomocą”, „PDF Reader by Paker”.</summary>
internal static class Platform
{
    public static void Start(string exe, string arg)
    {
        var psi = new ProcessStartInfo(exe) { UseShellExecute = false };
        psi.ArgumentList.Add(arg);
        Process.Start(psi);
    }

    public static void OpenUrl(string url)
    {
        if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
            !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
            !url.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase)) return;
        if (OperatingSystem.IsWindows()) Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        else Start(OperatingSystem.IsMacOS() ? "open" : "xdg-open", url);
    }

    /// <summary>Ścieżka do PakerReader.exe, jeśli zainstalowano „PDF Reader by Paker”.</summary>
    public static string? ReaderPath()
    {
        if (!OperatingSystem.IsWindows()) return null;
        try
        {
            using var hk = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64)
                .OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerReader");
            if (hk?.GetValue("InstallLocation") is string dir)
            {
                string exe = Path.Combine(dir, "PakerReader.exe");
                if (File.Exists(exe)) return exe;
            }
        }
        catch { }
        return null;
    }

    /// <summary>Pokazuje folder z zapisanymi plikami.</summary>
    public static void OpenFolder(string dir)
    {
        try
        {
            if (OperatingSystem.IsWindows()) Process.Start(new ProcessStartInfo("explorer.exe", $"\"{dir}\"") { UseShellExecute = false });
            else Start(OperatingSystem.IsMacOS() ? "open" : "xdg-open", dir);
        }
        catch { }
    }

    /// <summary>
    /// Dodaje program do „Otwórz za pomocą” dla PDF i zdjęć oraz polecenie „Edytuj w PDF Editor” w menu Eksploratora
    /// (dla bieżącego użytkownika – wersja przenośna). Nie zmienia domyślnego programu do PDF.
    /// </summary>
    public static void RegisterFileType()
    {
        if (!OperatingSystem.IsWindows()) return;
        string exe = Environment.ProcessPath ?? Path.Combine(AppContext.BaseDirectory, "PakerEditor.exe");
        using var cls = Registry.CurrentUser.CreateSubKey(@"Software\Classes");
        using (var a = cls.CreateSubKey(@"Applications\PakerEditor.exe"))
        {
            a.SetValue("FriendlyAppName", "PDF Editor by Paker");
            using (var c = a.CreateSubKey(@"shell\open\command")) c.SetValue("", $"\"{exe}\" \"%1\"");
            using var st = a.CreateSubKey("SupportedTypes");
            foreach (var ext in new[] { ".pdf", ".jpg", ".jpeg", ".png" }) st.SetValue(ext, "");
        }
        using (var e = cls.CreateSubKey(@".pdf\OpenWithList\PakerEditor.exe")) { }
        using (var v = cls.CreateSubKey(@"SystemFileAssociations\.pdf\shell\PakerEditor"))
        {
            v.SetValue("", Lang.T("Edytuj w PDF Editor", "Edit in PDF Editor"));
            v.SetValue("Icon", $"\"{exe}\",0");
            v.SetValue("MultiSelectModel", "Player");
            using var c = v.CreateSubKey("command");
            c.SetValue("", $"\"{exe}\" \"%1\"");
        }
        ShellNotify();
    }

    public static void UnregisterFileType()
    {
        if (!OperatingSystem.IsWindows()) return;
        try
        {
            using var cls = Registry.CurrentUser.OpenSubKey(@"Software\Classes", true);
            cls?.DeleteSubKeyTree(@"Applications\PakerEditor.exe", false);
            cls?.DeleteSubKeyTree(@".pdf\OpenWithList\PakerEditor.exe", false);
            cls?.DeleteSubKeyTree(@"SystemFileAssociations\.pdf\shell\PakerEditor", false);
        }
        catch { }
        ShellNotify();
    }

    [System.Runtime.InteropServices.DllImport("shell32.dll")]
    private static extern void SHChangeNotify(int eventId, int flags, IntPtr item1, IntPtr item2);
    private static void ShellNotify()
    {
        try { SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero); } catch { }
    }
}

/// <summary>Teksty okien systemowych (otwórz/zapisz) w języku systemu.</summary>
internal static class Lang
{
    private static readonly bool Pl = CultureInfo.CurrentUICulture.Name.StartsWith("pl", StringComparison.OrdinalIgnoreCase)
        || (Environment.GetEnvironmentVariable("LANG") ?? "").StartsWith("pl", StringComparison.OrdinalIgnoreCase);
    public static string T(string pl, string en) => Pl ? pl : en;
}

/// <summary>Ustawienia programu (rozmiar okna, ostatni folder) w pliku JSON.</summary>
internal static class AppSettings
{
    public static string Dir
    {
        get
        {
            string root = OperatingSystem.IsWindows()
                ? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
                : Environment.GetEnvironmentVariable("XDG_CONFIG_HOME") is { Length: > 0 } x ? x
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".config");
            string d = Path.Combine(root, "Paker", "PDFEditor");
            Directory.CreateDirectory(d);
            return d;
        }
    }

    /// <summary>Dane przeglądarki (ustawienia interfejsu, zapamiętane podpisy).</summary>
    public static string WebDataDir => Path.Combine(Dir, "WebView");

    private static string FilePath => Path.Combine(Dir, "settings.json");

    private static JsonObject Load()
    {
        try { return JsonNode.Parse(File.ReadAllText(FilePath)) as JsonObject ?? new(); } catch { return new(); }
    }

    private static void Store(JsonObject o)
    {
        try { File.WriteAllText(FilePath, o.ToJsonString(new JsonSerializerOptions { WriteIndented = true })); } catch { }
    }

    public static (int w, int h, bool max) WindowSize
    {
        get
        {
            var o = Load();
            int w = (int?)o["width"] ?? 1200, h = (int?)o["height"] ?? 860;
            return (Math.Clamp(w, 420, 8000), Math.Clamp(h, 360, 8000), (bool?)o["maximized"] ?? false);
        }
    }

    public static void SaveWindow(int w, int h, bool max)
    {
        var o = Load();
        o["maximized"] = max;
        if (!max) { o["width"] = w; o["height"] = h; }
        Store(o);
    }

    public static string LastFolder
    {
        get
        {
            var d = (string?)Load()["lastFolder"];
            return d != null && Directory.Exists(d) ? d : Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        }
        set { var o = Load(); o["lastFolder"] = value; Store(o); }
    }
}

/// <summary>Lista ostatnio otwieranych plików.</summary>
internal static class Recent
{
    private static string FilePath => Path.Combine(AppSettings.Dir, "recent.json");

    public static List<string> List()
    {
        try
        {
            return (JsonSerializer.Deserialize<List<string>>(File.ReadAllText(FilePath)) ?? new())
                .Where(File.Exists).Take(12).ToList();
        }
        catch { return new(); }
    }

    public static void Add(string path)
    {
        var l = List();
        l.RemoveAll(p => string.Equals(p, path, OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal));
        l.Insert(0, path);
        Store(l);
    }

    public static void Remove(string path)
    {
        var l = List();
        l.RemoveAll(p => p == path);
        Store(l);
    }

    private static void Store(List<string> l)
    {
        try { File.WriteAllText(FilePath, JsonSerializer.Serialize(l.Take(12))); } catch { }
    }
}
