; Instalator „PDF Editor by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "PDF Editor by Paker"
!define EXE "PakerEditor.exe"
!ifndef VERSION
  !define VERSION "0.20.7"
!endif
!ifndef SRCDIR
  !define SRCDIR "..\publish"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerEditor"

Name "${APPNAME}"
!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "PDFEditor-Windows7.exe"
InstallDir "$PROGRAMFILES32\PDF Editor by Paker"
!else
OutFile "PakerEditor-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\PDF Editor by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "${APPNAME} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "pakereditor.ico"
!define MUI_UNICON "pakereditor.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\PDFEditor"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (6 klatek, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  File "/oname=$PLUGINSDIR\wa5.bmp" "welcome-5.bmp"
  File "/oname=$PLUGINSDIR\wa6.bmp" "welcome-6.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 200
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 10
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 5
    IntOp $0 11 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString T_WELCOME ${LANG_POLISH} "Edytor PDF by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "PDF Editor by Paker"
LangString T_WELCOME ${LANG_GERMAN} "PDF-Editor by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Éditeur PDF by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Editor de PDF by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Editor PDF by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Editor de PDF by Paker"
LangString T_WELCOME ${LANG_DUTCH} "PDF-editor by Paker"
LangString T_WELCOME ${LANG_CZECH} "Editor PDF by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Editor PDF by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Редактор PDF by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Редактор PDF by Paker"
LangString T_WELCOME ${LANG_TURKISH} "PDF Düzenleyici by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "PDF 编辑器 by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Darmowy edytor plików PDF z rodziny programów Paker – bez konta i bez wysyłania plików do internetu.$\r$\nObraca, usuwa i przestawia strony, łączy i dzieli pliki, zamienia zdjęcia na PDF i PDF na obrazy, dodaje numery stron, znak wodny i hasło, zmniejsza rozmiar plików.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "A free PDF editor from the Paker family of programs – no account and no uploading files to the internet.$\r$\nIt rotates, deletes and reorders pages, merges and splits files, turns pictures into PDFs and PDFs into pictures, adds page numbers, watermarks and passwords, and reduces file size.$\r$\n$\r$\nClick Next to continue."
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Ein kostenloser PDF-Editor aus der Paker-Programmfamilie – ohne Konto und ohne Hochladen ins Internet.$\r$\nEr dreht, löscht und sortiert Seiten, fügt Dateien zusammen und teilt sie, macht aus Bildern PDFs und aus PDFs Bilder, fügt Seitenzahlen, Wasserzeichen und Passwörter hinzu und verringert die Dateigröße.$\r$\n$\r$\nKlicken Sie auf Weiter, um fortzufahren."
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Un éditeur PDF gratuit de la famille Paker – sans compte et sans envoi de fichiers sur Internet.$\r$\nIl pivote, supprime et réordonne les pages, fusionne et scinde les fichiers, transforme des images en PDF et des PDF en images, ajoute numéros de page, filigranes et mots de passe, et réduit la taille des fichiers.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Un editor de PDF gratuito de la familia Paker, sin cuenta y sin subir archivos a internet.$\r$\nGira, elimina y reordena páginas, une y divide archivos, convierte imágenes en PDF y PDF en imágenes, añade números de página, marcas de agua y contraseñas y reduce el tamaño.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Un editor PDF gratuito della famiglia Paker – senza account e senza caricare file su Internet.$\r$\nRuota, elimina e riordina le pagine, unisce e divide i file, trasforma immagini in PDF e PDF in immagini, aggiunge numeri di pagina, filigrane e password e riduce le dimensioni.$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Um editor de PDF gratuito da família Paker – sem conta e sem enviar arquivos para a internet.$\r$\nGira, exclui e reordena páginas, junta e divide arquivos, transforma imagens em PDF e PDF em imagens, adiciona números de página, marcas-d’água e senhas e reduz o tamanho.$\r$\n$\r$\nClique em Avançar para continuar."
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Een gratis PDF-editor uit de Paker-familie – zonder account en zonder bestanden naar internet te uploaden.$\r$\nDraait, verwijdert en ordent pagina’s, voegt bestanden samen en splitst ze, maakt pdf’s van afbeeldingen en afbeeldingen van pdf’s, voegt paginanummers, watermerken en wachtwoorden toe en verkleint bestanden.$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_WELCOME_TEXT ${LANG_CZECH} "Bezplatný editor PDF z rodiny programů Paker – bez účtu a bez nahrávání souborů na internet.$\r$\nOtáčí, maže a řadí stránky, spojuje a dělí soubory, převádí obrázky na PDF a PDF na obrázky, přidává čísla stránek, vodoznaky a hesla a zmenšuje soubory.$\r$\n$\r$\nPokračujte kliknutím na Další."
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Bezplatný editor PDF z rodiny programov Paker – bez účtu a bez nahrávania súborov na internet.$\r$\nOtáča, maže a radí strany, spája a delí súbory, prevádza obrázky na PDF a PDF na obrázky, pridáva čísla strán, vodoznaky a heslá a zmenšuje súbory.$\r$\n$\r$\nPokračujte kliknutím na Ďalej."
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Безкоштовний редактор PDF із родини програм Paker – без облікового запису й без завантаження файлів в інтернет.$\r$\nПовертає, видаляє й упорядковує сторінки, об’єднує та розділяє файли, перетворює зображення на PDF і PDF на зображення, додає номери сторінок, водяні знаки й паролі та зменшує розмір.$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Бесплатный редактор PDF из семейства программ Paker – без учётной записи и без загрузки файлов в интернет.$\r$\nПоворачивает, удаляет и упорядочивает страницы, объединяет и разделяет файлы, превращает изображения в PDF и PDF в изображения, добавляет номера страниц, водяные знаки и пароли и уменьшает размер.$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Paker ailesinden ücretsiz bir PDF düzenleyici – hesap yok, dosyalar internete yüklenmez.$\r$\nSayfaları döndürür, siler ve sıralar, dosyaları birleştirir ve böler, resimleri PDF’e ve PDF’leri resme çevirir, sayfa numarası, filigran ve parola ekler, dosya boyutunu küçültür.$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "Paker 系列中的免费 PDF 编辑器——无需账户,也不会把文件上传到互联网。$\r$\n可旋转、删除和重排页面,合并与拆分文件,将图片转为 PDF、PDF 转为图片,添加页码、水印和密码,并压缩文件大小。$\r$\n$\r$\n单击“下一步”继续。"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH ${LANG_ITALIAN} "Fatto"
LangString T_FINISH ${LANG_PORTUGUESEBR} "Pronto"
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH ${LANG_TURKISH} "Tamam"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_POLISH} "Edytor PDF by Paker jest zainstalowany.$\r$\n$\r$\nWskazówka: kliknij plik PDF prawym przyciskiem myszy i wybierz „Edytuj w Edytorze PDF”."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "PDF Editor by Paker is installed.$\r$\n$\r$\nTip: right-click a PDF file and choose “Edit in PDF Editor”."
LangString T_FINISH_TEXT ${LANG_GERMAN} "PDF-Editor by Paker wurde installiert.$\r$\n$\r$\nTipp: Klicken Sie mit der rechten Maustaste auf eine PDF-Datei und wählen Sie „In PDF-Editor bearbeiten“."
LangString T_FINISH_TEXT ${LANG_FRENCH} "Éditeur PDF by Paker est installé.$\r$\n$\r$\nAstuce : faites un clic droit sur un fichier PDF et choisissez « Modifier dans l’Éditeur PDF »."
LangString T_FINISH_TEXT ${LANG_SPANISH} "Editor de PDF by Paker está instalado.$\r$\n$\r$\nConsejo: haz clic derecho en un archivo PDF y elige «Editar en el Editor de PDF»."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Editor PDF by Paker è installato.$\r$\n$\r$\nSuggerimento: fai clic destro su un file PDF e scegli “Modifica con Editor PDF”."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "O Editor de PDF by Paker está instalado.$\r$\n$\r$\nDica: clique com o botão direito num arquivo PDF e escolha “Editar no Editor de PDF”."
LangString T_FINISH_TEXT ${LANG_DUTCH} "PDF-editor by Paker is geïnstalleerd.$\r$\n$\r$\nTip: klik met de rechtermuisknop op een PDF-bestand en kies ‘Bewerken in PDF-editor’."
LangString T_FINISH_TEXT ${LANG_CZECH} "Editor PDF by Paker je nainstalován.$\r$\n$\r$\nTip: klikněte pravým tlačítkem na soubor PDF a zvolte „Upravit v Editoru PDF“."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Editor PDF by Paker je nainštalovaný.$\r$\n$\r$\nTip: kliknite pravým tlačidlom na súbor PDF a zvoľte „Upraviť v Editore PDF“."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Редактор PDF by Paker встановлено.$\r$\n$\r$\nПорада: клацніть правою кнопкою файл PDF і виберіть «Редагувати в Редакторі PDF»."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Редактор PDF by Paker установлен.$\r$\n$\r$\nСовет: щёлкните правой кнопкой файл PDF и выберите «Изменить в Редакторе PDF»."
LangString T_FINISH_TEXT ${LANG_TURKISH} "PDF Düzenleyici by Paker kuruldu.$\r$\n$\r$\nİpucu: bir PDF dosyasına sağ tıklayıp “PDF Düzenleyici’de düzenle” seçeneğini seçin."
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "PDF 编辑器 by Paker 已安装。$\r$\n$\r$\n提示:右键单击 PDF 文件并选择“在 PDF 编辑器中编辑”。"
LangString T_RUN ${LANG_POLISH} "Uruchom Edytor PDF by Paker"
LangString T_RUN ${LANG_ENGLISH} "Run PDF Editor by Paker"
LangString T_RUN ${LANG_GERMAN} "PDF-Editor by Paker starten"
LangString T_RUN ${LANG_FRENCH} "Lancer Éditeur PDF by Paker"
LangString T_RUN ${LANG_SPANISH} "Ejecutar Editor de PDF by Paker"
LangString T_RUN ${LANG_ITALIAN} "Avvia Editor PDF by Paker"
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Editor de PDF by Paker"
LangString T_RUN ${LANG_DUTCH} "PDF-editor by Paker starten"
LangString T_RUN ${LANG_CZECH} "Spustit Editor PDF by Paker"
LangString T_RUN ${LANG_SLOVAK} "Spustiť Editor PDF by Paker"
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Редактор PDF by Paker"
LangString T_RUN ${LANG_RUSSIAN} "Запустить Редактор PDF by Paker"
LangString T_RUN ${LANG_TURKISH} "PDF Düzenleyici by Paker uygulamasını çalıştır"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 PDF 编辑器 by Paker"
LangString T_VERB ${LANG_POLISH} "Edytuj w Edytorze PDF"
LangString T_VERB ${LANG_ENGLISH} "Edit in PDF Editor"
LangString T_VERB ${LANG_GERMAN} "In PDF-Editor bearbeiten"
LangString T_VERB ${LANG_FRENCH} "Modifier dans l’Éditeur PDF"
LangString T_VERB ${LANG_SPANISH} "Editar en el Editor de PDF"
LangString T_VERB ${LANG_ITALIAN} "Modifica con Editor PDF"
LangString T_VERB ${LANG_PORTUGUESEBR} "Editar no Editor de PDF"
LangString T_VERB ${LANG_DUTCH} "Bewerken in PDF-editor"
LangString T_VERB ${LANG_CZECH} "Upravit v Editoru PDF"
LangString T_VERB ${LANG_SLOVAK} "Upraviť v Editore PDF"
LangString T_VERB ${LANG_UKRAINIAN} "Редагувати в Редакторі PDF"
LangString T_VERB ${LANG_RUSSIAN} "Изменить в Редакторе PDF"
LangString T_VERB ${LANG_TURKISH} "PDF Düzenleyici’de düzenle"
LangString T_VERB ${LANG_SIMPCHINESE} "在 PDF 编辑器中编辑"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt 64-Bit-Windows 10 oder 11."
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_X64 ${LANG_UKRAINIAN} "Ця програма потребує 64-розрядної Windows 10 або 11."
LangString M_X64 ${LANG_RUSSIAN} "Этой программе нужна 64-разрядная Windows 10 или 11."
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_X64 ${LANG_SIMPCHINESE} "此程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_POLISH} "Darmowy edytor PDF – strony, łączenie, podział"
LangString M_SHORTCUT ${LANG_ENGLISH} "Free PDF editor – pages, merge, split"
LangString M_SHORTCUT ${LANG_GERMAN} "Kostenloser PDF-Editor – Seiten, Zusammenfügen, Teilen"
LangString M_SHORTCUT ${LANG_FRENCH} "Éditeur PDF gratuit – pages, fusion, scission"
LangString M_SHORTCUT ${LANG_SPANISH} "Editor de PDF gratuito: páginas, unir, dividir"
LangString M_SHORTCUT ${LANG_ITALIAN} "Editor PDF gratuito – pagine, unione, divisione"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Editor de PDF gratuito – páginas, juntar, dividir"
LangString M_SHORTCUT ${LANG_DUTCH} "Gratis PDF-editor – pagina’s, samenvoegen, splitsen"
LangString M_SHORTCUT ${LANG_CZECH} "Bezplatný editor PDF – stránky, spojování, dělení"
LangString M_SHORTCUT ${LANG_SLOVAK} "Bezplatný editor PDF – strany, spájanie, delenie"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Безкоштовний редактор PDF – сторінки, об’єднання, поділ"
LangString M_SHORTCUT ${LANG_RUSSIAN} "Бесплатный редактор PDF – страницы, объединение, разделение"
LangString M_SHORTCUT ${LANG_TURKISH} "Ücretsiz PDF düzenleyici – sayfalar, birleştirme, bölme"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "免费 PDF 编辑器——页面、合并、拆分"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
LangString M_WEBVIEW ${LANG_POLISH} "Instalowanie składnika Microsoft Edge WebView2 (może potrwać kilka minut)…"
LangString M_WEBVIEW ${LANG_ENGLISH} "Installing the Microsoft Edge WebView2 component (this may take a few minutes)…"
LangString M_WEBVIEW ${LANG_GERMAN} "Microsoft Edge WebView2 wird installiert (kann einige Minuten dauern)…"
LangString M_WEBVIEW ${LANG_FRENCH} "Installation du composant Microsoft Edge WebView2 (quelques minutes)…"
LangString M_WEBVIEW ${LANG_SPANISH} "Instalando el componente Microsoft Edge WebView2 (puede tardar unos minutos)…"
LangString M_WEBVIEW ${LANG_ITALIAN} "Installazione del componente Microsoft Edge WebView2 (può richiedere alcuni minuti)…"
LangString M_WEBVIEW ${LANG_PORTUGUESEBR} "Instalando o componente Microsoft Edge WebView2 (pode levar alguns minutos)…"
LangString M_WEBVIEW ${LANG_DUTCH} "Microsoft Edge WebView2 wordt geïnstalleerd (dit kan enkele minuten duren)…"
LangString M_WEBVIEW ${LANG_CZECH} "Instaluje se součást Microsoft Edge WebView2 (může trvat několik minut)…"
LangString M_WEBVIEW ${LANG_SLOVAK} "Inštaluje sa súčasť Microsoft Edge WebView2 (môže trvať niekoľko minút)…"
LangString M_WEBVIEW ${LANG_UKRAINIAN} "Встановлення компонента Microsoft Edge WebView2 (може тривати кілька хвилин)…"
LangString M_WEBVIEW ${LANG_RUSSIAN} "Установка компонента Microsoft Edge WebView2 (может занять несколько минут)…"
LangString M_WEBVIEW ${LANG_TURKISH} "Microsoft Edge WebView2 bileşeni kuruluyor (birkaç dakika sürebilir)…"
LangString M_WEBVIEW ${LANG_SIMPCHINESE} "正在安装 Microsoft Edge WebView2 组件(可能需要几分钟)…"

; ───── składnik WebView2 (okno programu) ─────
; Windows 11 ma go zawsze, Windows 10 nie zawsze. $0 = "1", gdy jest wpis i prawdziwe pliki
; (sam wpis zostaje po programach „odchudzających” Windows, a instalator Microsoftu uznaje wtedy, że nie ma nic do zrobienia).
!define WV2KEY "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
Function WebViewCheck
  Push $1
  Push $2
  StrCpy $0 ""
  SetRegView 32
  ReadRegStr $1 HKLM "${WV2KEY}" "pv"
  ReadRegStr $2 HKLM "${WV2KEY}" "location"
  ${If} $1 != ""
  ${AndIf} $1 != "0.0.0.0"
    ${If} $2 == ""
      StrCpy $2 "$PROGRAMFILES32\Microsoft\EdgeWebView\Application"
    ${EndIf}
    ${If} ${FileExists} "$2\$1\msedgewebview2.exe"
      StrCpy $0 "1"
    ${Else}
      DeleteRegValue HKLM "${WV2KEY}" "pv"
    ${EndIf}
  ${EndIf}
  SetRegView 64
  Pop $2
  Pop $1
FunctionEnd

Function WebViewInstall
!ifndef LEGACY ; starsze Windows: okno rysuje dołączony Electron 22
  Call WebViewCheck
  ${If} $0 != "1"
    DetailPrint "$(M_WEBVIEW)"
    InitPluginsDir
    File "/oname=$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" "MicrosoftEdgeWebview2Setup.exe"
    ; bez internetu się nie uda – wtedy program sam zaproponuje instalację przy pierwszym uruchomieniu
    ClearErrors
    ExecWait '"$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" /silent /install' $0
    DetailPrint "WebView2: $0"
    ClearErrors
  ${EndIf}
!endif
FunctionEnd

Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd


; ekran końcowy: obraz skalowany do panelu (domyślnie MUI rozciąga go z niskiej rozdzielczości i jest rozmyty)
Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "PakerEditor"
  nsExec::Exec 'taskkill /im ${EXE} /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „PDF Editor by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "PDF Editor by Paker"
    StrCpy $INSTDIR "$INSTDIR\PDF Editor by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  RMDir /r "$INSTDIR\web"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  ; „Otwórz za pomocą” (PDF i zdjęcia) i „Edytuj w PDF Editor” w menu Eksploratora – bez zmiany domyślnego programu do PDF
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}" "FriendlyAppName" "${APPNAME}"
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\DefaultIcon" "" "$INSTDIR\pakereditor.ico"
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\SupportedTypes" ".pdf" ""
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\SupportedTypes" ".jpg" ""
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\SupportedTypes" ".jpeg" ""
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\SupportedTypes" ".png" ""
  WriteRegStr HKLM "Software\Classes\.pdf\OpenWithList\${EXE}" "" ""
  WriteRegStr HKLM "Software\Classes\SystemFileAssociations\.pdf\shell\PakerEditor" "" "$(T_VERB)"
  WriteRegStr HKLM "Software\Classes\SystemFileAssociations\.pdf\shell\PakerEditor" "Icon" '"$INSTDIR\${EXE}",0'
  WriteRegStr HKLM "Software\Classes\SystemFileAssociations\.pdf\shell\PakerEditor" "MultiSelectModel" "Player"
  WriteRegStr HKLM "Software\Classes\SystemFileAssociations\.pdf\shell\PakerEditor\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"

  CreateShortCut "$SMPROGRAMS\PDF Editor by Paker.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ; Windows zapamiętuje ikony, także te, których raz nie udało się wczytać (np. w trakcie aktualizacji)
  System::Call 'shell32::SHChangeNotify(i 0x00002000, i 0x1005, w "$INSTDIR\${EXE}", p 0)'
  nsExec::Exec '"$SYSDIR\ie4uinit.exe" -show'

  Call WebViewInstall
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im ${EXE} /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Classes\Applications\${EXE}"
  DeleteRegKey HKLM "Software\Classes\.pdf\OpenWithList\${EXE}"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.pdf\shell\PakerEditor"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\PDFEditor"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\PDF Editor by Paker.lnk"
  ${un.GetFileName} "$INSTDIR" $0
  ${If} $0 == "PDF Editor by Paker"
    RMDir /r "$INSTDIR"
  ${Else}
    Delete "$INSTDIR\${EXE}"
    Delete "$INSTDIR\Odinstaluj.exe"
    RMDir "$INSTDIR"
  ${EndIf}
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
