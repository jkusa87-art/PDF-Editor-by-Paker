using System.Collections.Generic;
using System.Globalization;

namespace PakerEditor;

/// <summary>Teksty okien systemowych i błędów: język wybrany w programie, inaczej systemowy, a gdy go nie ma – angielski.</summary>
internal static class Lang
{
    // kolejność w tablicach: en, potem jak w web/i18n-more.js
    private static readonly string[] Codes = { "en", "de", "fr", "es", "it", "pt", "nl", "cs", "sk", "uk", "ru", "tr", "zh" };
    private static readonly Dictionary<string, string[]> Texts = new()
    {
        ["Otwórz plik PDF"] = new[] { "Open PDF file", "PDF-Datei öffnen", "Ouvrir un fichier PDF", "Abrir un archivo PDF", "Apri un file PDF", "Abrir um arquivo PDF", "Een PDF-bestand openen", "Otevřít soubor PDF", "Otvoriť súbor PDF", "Відкрити PDF-файл", "Открыть PDF-файл", "PDF dosyası aç", "打开 PDF 文件" },
        ["Pliki PDF"] = new[] { "PDF files", "PDF-Dateien", "Fichiers PDF", "Archivos PDF", "File PDF", "Arquivos PDF", "PDF-bestanden", "Soubory PDF", "Súbory PDF", "Файли PDF", "Файлы PDF", "PDF dosyaları", "PDF 文件" },
        ["Pliki PDF i zdjęcia"] = new[] { "PDF files and pictures", "PDF-Dateien und Bilder", "Fichiers PDF et images", "Archivos PDF e imágenes", "File PDF e immagini", "Arquivos PDF e imagens", "PDF-bestanden en afbeeldingen", "Soubory PDF a obrázky", "Súbory PDF a obrázky", "Файли PDF і зображення", "Файлы PDF и изображения", "PDF dosyaları ve resimler", "PDF 文件和图片" },
        ["Zdjęcia"] = new[] { "Pictures", "Bilder", "Images", "Imágenes", "Immagini", "Imagens", "Afbeeldingen", "Obrázky", "Obrázky", "Зображення", "Изображения", "Resimler", "图片" },
        ["Wszystkie pliki"] = new[] { "All files", "Alle Dateien", "Tous les fichiers", "Todos los archivos", "Tutti i file", "Todos os arquivos", "Alle bestanden", "Všechny soubory", "Všetky súbory", "Усі файли", "Все файлы", "Tüm dosyalar", "所有文件" },
        ["Dodaj pliki"] = new[] { "Add files", "Dateien hinzufügen", "Ajouter des fichiers", "Añadir archivos", "Aggiungi file", "Adicionar arquivos", "Bestanden toevoegen", "Přidat soubory", "Pridať súbory", "Додати файли", "Добавить файлы", "Dosya ekle", "添加文件" },
        ["Zapisz plik PDF"] = new[] { "Save PDF file", "PDF-Datei speichern", "Enregistrer le PDF", "Guardar archivo PDF", "Salva file PDF", "Salvar arquivo PDF", "PDF-bestand opslaan", "Uložit soubor PDF", "Uložiť súbor PDF", "Зберегти PDF-файл", "Сохранить PDF-файл", "PDF dosyasını kaydet", "保存 PDF 文件" },
        ["Wybierz folder, w którym zapisać pliki"] = new[] { "Choose a folder for the files", "Ordner für die Dateien wählen", "Choisir un dossier pour les fichiers", "Elige una carpeta para los archivos", "Scegli una cartella per i file", "Escolha uma pasta para os arquivos", "Kies een map voor de bestanden", "Vyberte složku pro soubory", "Vyberte priečinok pre súbory", "Виберіть теку для файлів", "Выберите папку для файлов", "Dosyalar için bir klasör seçin", "选择保存文件的文件夹" },
        ["Suma kontrolna się nie zgadza – plik jest uszkodzony."] = new[] { "Checksum mismatch – the file is damaged.", "Prüfsumme stimmt nicht – die Datei ist beschädigt.", "Somme de contrôle incorrecte – le fichier est endommagé.", "La suma de comprobación no coincide: el archivo está dañado.", "Checksum errato – il file è danneggiato.", "A soma de verificação não confere – o arquivo está danificado.", "Controlegetal klopt niet – het bestand is beschadigd.", "Kontrolní součet nesouhlasí – soubor je poškozený.", "Kontrolný súčet nesedí – súbor je poškodený.", "Контрольна сума не збігається — файл пошкоджено.", "Контрольная сумма не совпадает — файл повреждён.", "Sağlama toplamı uyuşmuyor – dosya bozuk.", "校验和不匹配,文件已损坏。" },
        ["Nie można zapisać pliku"] = new[] { "Could not save the file", "Datei kann nicht gespeichert werden", "Impossible d’enregistrer le fichier", "No se puede guardar el archivo", "Impossibile salvare il file", "Não é possível salvar o arquivo", "Kan het bestand niet opslaan", "Soubor nelze uložit", "Súbor sa nedá uložiť", "Неможливо зберегти файл", "Невозможно сохранить файл", "Dosya kaydedilemiyor", "无法保存文件" },
        ["Nie można utworzyć pliku"] = new[] { "Could not create the file", "Datei kann nicht erstellt werden", "Impossible de créer le fichier", "No se puede crear el archivo", "Impossibile creare il file", "Não é possível criar o arquivo", "Kan het bestand niet maken", "Soubor nelze vytvořit", "Súbor sa nedá vytvoriť", "Неможливо створити файл", "Невозможно создать файл", "Dosya oluşturulamıyor", "无法创建文件" },
        ["Edytuj w Edytorze PDF"] = new[] { "Edit in PDF Editor", "In PDF-Editor bearbeiten", "Modifier dans l’Éditeur PDF", "Editar en el Editor de PDF", "Modifica con Editor PDF", "Editar no Editor de PDF", "Bewerken in PDF-editor", "Upravit v Editoru PDF", "Upraviť v Editore PDF", "Редагувати в Редакторі PDF", "Изменить в Редакторе PDF", "PDF Düzenleyici’de düzenle", "在 PDF 编辑器中编辑" },
    };

    private static string _code = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;

    /// <summary>Język wybrany w programie (kod z interfejsu).</summary>
    public static void Set(string code) { if (!string.IsNullOrEmpty(code)) _code = code; }

    public static string T(string pl)
    {
        if (_code == "pl") return pl;
        if (!Texts.TryGetValue(pl, out var t)) return pl;
        int i = System.Array.IndexOf(Codes, _code);
        return t[i < 0 ? 0 : i];
    }

    /// <summary>Jak <see cref="T(string)"/>; <paramref name="en"/> – gdy tekstu nie ma w tabeli.</summary>
    public static string T(string pl, string en) => _code == "pl" ? pl : Texts.ContainsKey(pl) ? T(pl) : en;
}
