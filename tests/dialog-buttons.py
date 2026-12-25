"""Przyciski każdego okienka mają być widoczne bez przewijania, także gdy klawiatura ekranowa zabiera większość okna."""
import functools, http.server, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

SIZES = [(1366, 768), (390, 780), (360, 330), (320, 250), (780, 190)]
HIDDEN = """(()=>{const hidden=[];
  const all=[...document.querySelectorAll('dialog.dlg')];
  if(all.length<10)throw Error('dialogs missing');
  for(const d of all){
    if(d.id==='dlgConfirm')document.getElementById('confirmButtons').innerHTML='<button value="cancel">Anuluj</button><button value="ok" class="primary">OK</button>';
    d.showModal();
    for(const b of d.querySelectorAll('.buttons button')){
      if(!b.offsetWidth)continue;
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(r.top<0||r.left<0||r.right>innerWidth||r.bottom>innerHeight||!b.contains(document.elementFromPoint(x,y)))hidden.push(d.id+':'+(b.value||b.id));
    }
    d.close();
  }
  return hidden})()"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


def main():
    web = Path(__file__).resolve().parents[1] / "web"
    failed = []
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=web)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            params = {"args": ["--no-sandbox"]}
            if os.environ.get("CHROMIUM_PATH"): params["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**params)
            for lang in ("pl-PL", "de-DE", "ru-RU"):
                for w, h in SIZES:
                    page = browser.new_page(viewport={"width": w, "height": h}, locale=lang)
                    page.route("**/*", lambda r: r.continue_() if "127.0.0.1" in r.request.url else r.abort())
                    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
                    # bez napisów test niczego by nie sprawdzał: długie słowa poszerzają przyciski
                    page.wait_for_function("document.querySelector('#dlgSign h3').textContent.trim().length>2")
                    hidden = page.evaluate(HIDDEN)
                    print(lang, f"{w}x{h}", hidden or "ok", flush=True)
                    if hidden: failed.append((lang, w, h, hidden))
                    if os.environ.get("SHOTS") and lang == "pl-PL":
                        for d in ("dlgSplit", "dlgNumbers", "dlgSign", "dlgWatermark"):
                            page.evaluate(f"document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('{d}').showModal()")
                            page.screenshot(path=f"{os.environ['SHOTS']}/e-{d}-{w}x{h}.png")
                    page.close()
            browser.close()
    assert not failed, failed


if __name__ == "__main__": main()
