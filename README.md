<p align="center"><img src="art/pakereditor-512.png" width="160" alt="PDF Editor by Paker"></p>

<h1 align="center">PDF Editor by Paker</h1>

<p align="center"><b>Darmowy edytor PDF – na komputer i telefon.</b><br>
Z rodziny programów <a href="https://github.com/jkusa87-art/Paker">Paker</a>.<br>
<a href="README.en.md">English version</a></p>

<p align="center">
  <img src="docs/screenshots/strony.png" width="74%" alt="Miniatury stron: przestawianie, obracanie, usuwanie">
  <img src="docs/screenshots/telefon.png" width="22%" alt="Wersja na Androida">
</p>
<p align="center">
  <img src="docs/screenshots/ciemny.png" width="49%" alt="Ciemny motyw">
</p>

## Pobierz najnowszą wersję

| | Platforma | Plik |
|---|---|---|
| 💻 | **Windows** 10 / 11 | [PDFEditor-Windows.exe](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest/download/PDFEditor-Windows.exe) |
| 📱 | **Android** 8 i nowszy | [PDFEditor-Android.apk](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest/download/PDFEditor-Android.apk) |
| 🐧 | **Linux** (AppImage) | [PDFEditor-Linux.AppImage](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest/download/PDFEditor-Linux.AppImage) |
| 🍎 | **macOS** 11+ (Apple Silicon i Intel) | [PDFEditor-macOS-AppleSilicon.dmg](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest/download/PDFEditor-macOS-AppleSilicon.dmg) · [PDFEditor-macOS-Intel.dmg](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest/download/PDFEditor-macOS-Intel.dmg) |

Wersja przenośna, paczka `.deb` i `tar.gz` – na stronie [wydań](https://github.com/jkusa87-art/PDF-Editor-by-Paker/releases/latest).

## Dlaczego?

Edytory PDF w internecie każą wysyłać dokumenty na obcy serwer, a te na komputer często proszą o konto
albo o płatną subskrypcję, żeby zwyczajnie obrócić stronę. **PDF Editor by Paker** robi to samo za darmo:

- **za darmo**, bez konta – **pliki nigdy nie opuszczają Twojego urządzenia**,
- **za darmo dla wszystkich** – także dla firm, szkół i urzędów,
- ten sam wygląd i te same funkcje na Windows, Androidzie i Linuxie oraz [w przeglądarce](https://jkusa87-art.github.io/pdf-editor/).

## Co potrafi

- 🧱 **miniatury wszystkich stron** – przeciągnij stronę, żeby zmienić kolejność; zaznaczaj kilka naraz (Ctrl/Shift, na telefonie długie przytrzymanie)
- 🔄 **obracanie**, 🗑️ **usuwanie**, 📄 **powielanie** i **wstawianie pustych stron**, wyciąganie wybranych stron do nowego pliku
- 🧩 **łączenie plików** – dodaj kolejne PDF-y i zdjęcia, ułóż strony jak chcesz
- ✂️ **dzielenie** – co stronę, co N stron albo według zakresów (np. 1-3, 5, 8-10)
- 🖼️ **zdjęcia → PDF** (JPG, PNG i inne) oraz **PDF → JPG / PNG**
- 🔢 **numery stron** i 💧 **znak wodny** (z polskimi znakami)
- 🗜️ **zmniejszanie rozmiaru** pliku (przekompresowanie obrazów)
- 🔒 **hasło** – dodaj (AES-256) albo zdejmij; edycja właściwości dokumentu (tytuł, autor)
- ↩️ cofanie i ponawianie każdej zmiany, podgląd strony, 🌗 jasny i ciemny motyw, 14 języków (język systemu, a gdy go brak – angielski; do zmiany w ustawieniach)
- 📖 przycisk „Otwórz w PDF Reader” (jeśli masz [PDF Reader by Paker](https://github.com/jkusa87-art/PDF-Reader-by-Paker)); formularze i metadane edytowanego pliku zostają zachowane

## Ważne ograniczenia edycji

- Białe i czarne kształty jedynie zasłaniają treść. Dane pod nimi mogą nadal istnieć w PDF-ie. Nie używaj ich do anonimizacji.
- OCR rozpoznaje tekst na nieobróconych skanach; poprawka jest nanoszona na obraz. Nie gwarantuje identycznego kroju ani pełnego rozpoznania.
- W trudnych dokumentach część tekstu (np. zagnieżdżone obiekty Form XObject) może być tylko zasłonięta. Podpisy cyfrowe mogą zostać unieważnione przez edycję.

## Testy regresji

Po pobraniu zależności (`bash scripts/fetch-libs.sh`) uruchom `node --test tests/*.test.mjs`. Wydania wymagają przejścia tych testów.

## Opinie, błędy, pomysły

Program ma w menu **⋮ → Wyślij opinię / zgłoś błąd** – otwiera gotowy formularz na GitHubie:

- 💬 [Napisz opinię](https://github.com/jkusa87-art/PDF-Editor-by-Paker/issues/new?template=1-opinia.yml)
- 🐞 [Zgłoś błąd](https://github.com/jkusa87-art/PDF-Editor-by-Paker/issues/new?template=2-blad.yml)
- 💡 [Zaproponuj funkcję](https://github.com/jkusa87-art/PDF-Editor-by-Paker/issues/new?template=3-pomysl.yml)
- 🗨️ [Dyskusje i pytania](https://github.com/jkusa87-art/PDF-Editor-by-Paker/discussions)

Jeśli program Ci się przydał – zostaw ⭐ na GitHubie, to pomaga innym go znaleźć.

## Aktualizacje

Program raz na dobę sprawdza, czy jest nowa wersja, i proponuje aktualizację jednym kliknięciem
(można to wyłączyć w Ustawieniach; ręcznie: **⋮ → Sprawdź aktualizacje**):

- **Windows** – pobiera instalator, instaluje po cichu i uruchamia nową wersję,
- **Android** – pobiera nowy plik APK i otwiera instalator systemu (wersję ze Sklepu Play aktualizuje Sklep),
- **Linux** – AppImage podmienia się sam, paczka .deb otwiera się w instalatorze pakietów.

## Skróty klawiaturowe

| Skrót | Działanie |
|---|---|
| Ctrl+O | otwórz plik |
| Ctrl+S / Ctrl+Shift+S | zapisz / zapisz jako |
| Ctrl+A | zaznacz wszystkie strony |
| Delete | usuń zaznaczone strony |
| Ctrl + / Ctrl − | powiększ / pomniejsz miniatury |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Ctrl+W | zamknij dokument |

## Jak to jest zbudowane

- Edycja: tekst (też poprawianie istniejącego), obrazy (przesuwanie, zmiana rozmiaru, usuwanie), zakreślanie/podkreślanie/przekreślanie, pisak, podpis, wypełnianie formularzy, prostokąty i wizualne zasłanianie treści (nie jest to bezpieczna redakcja danych).
- `web/` – wspólny interfejs (HTML/JS): [pdf.js](https://github.com/mozilla/pdf.js) (Mozilla, Apache 2.0) pokazuje strony, a [pdf-lib](https://github.com/cantoo-scribe/pdf-lib) (MIT) zmienia dokument; `scripts/fetch-libs.sh` pobiera obie biblioteki
- `PakerEditor/` – program na Windows, Linuxa i macOS (.NET 8 + [Photino](https://github.com/tryphotino/photino.NET): WebView2 / WebKitGTK / WKWebView)
- `PakerEditorAndroid/` – aplikacja na Androida (.NET 8 for Android + WebView)
- `installer/` – instalator Windows (NSIS), `packaging/linux/` – AppImage, .deb, tar.gz

Na Linuxie program korzysta z systemowej biblioteki WebKitGTK 4.1
(`sudo apt install libwebkit2gtk-4.1-0` – paczka `.deb` instaluje ją sama).

Na macOS program nie jest jeszcze podpisany kontem Apple Developer: przy pierwszym uruchomieniu kliknij go prawym przyciskiem → **Otwórz** (albo zezwól w Ustawienia systemowe → Prywatność i ochrona).

## Licencja

[GNU GPL v3](LICENSE.txt) – darmowy do każdego zastosowania, także w firmie, szkole i urzędzie. Nazwa i logo nie są objęte licencją – szczegóły w [NOTICE.md](NOTICE.md). Komponenty zewnętrzne: [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

## Standard

Program trzyma się [standardu programów Paker](https://jkusa87-art.github.io/STANDARD.md): instalator, ikona i animacja, 14 języków, motyw, pasek banerowy.

### Trwałe zamazanie – kopia rastrowa (0.20.9)
W trybie **Kształty** narysuj pełne, czarne, nieobrócone prostokąty na wszystkich danych do usunięcia. Przed zapisaniem zmian wybierz **Trwałe zamazanie**. Eksport tworzy nowy PDF ze zdjęć wszystkich stron (200 dpi), po zastąpieniu pikseli pod maskami; nie kopiuje tekstu, formularzy, odnośników, załączników, źródłowych metadanych ani podpisów cyfrowych. Zapisz kopię pod nową nazwą i sprawdź każdą stronę przed udostępnieniem. Zwykły zapis z prostokątem NIE usuwa danych. Dokumenty zabezpieczone hasłem lub uprawnieniami są w tym trybie odrzucane.

Formularze: obsługa przycisków radio z wartościami eksportowymi oraz list i wielokrotnego wyboru z typowymi wartościami. Pola z różnymi nazwami wyświetlanymi i eksportowymi kierujemy do Reader; nie zmieniamy ich semantyki poprzez dowolny tekst.

### Kopie awaryjne (0.20.10)

Włącz kopie awaryjne w menu, aby zachować ostatnią ukończoną kopię PDF lokalnie. Kopie nie są dodatkowo szyfrowane, obowiązuje limit 8 kopii, 32 MiB na dokument i 96 MiB łącznie; chronione dokumenty są pomijane. Odzyskanie otwiera odrębny niezapisany dokument, nie nadpisuje oryginału. Na komputerze kopie przetrwają restart aplikacji; przeglądarka może usunąć własny magazyn. Niepotrzebne kopie usuń w menu odzyskiwania.
