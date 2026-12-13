// PDF Editor by Paker – edycja zawartości strony w widoku dużej strony:
// dopisywanie i zmiana tekstu, prostokąty, wstawianie obrazów oraz przesuwanie / zmiana rozmiaru / usuwanie obrazów z pliku.
// Zmiany trzymane są w p.ov (lista obiektów strony, w układzie współrzędnych PDF) i nanoszone na plik przy zapisie (editops.js).
import { LINE, ASC, FONT_FILES, fontKey, scanImages } from "./editops.js";
import { imageKind, loadLib } from "./pdfops.js";

const $ = id => document.getElementById(id);
const FAMILY = { sans: "PakerSans", serif: "PakerSerif", mono: "PakerMono" };
const DEFAULTS = { font: "sans", size: 14, color: "#000000", b: 0, i: 0 };

// ───────── czcionki (do podglądu w oknie i do pliku PDF – te same pliki) ─────────
const fontBytes = new Map();
const fontLoading = new Map();
export function loadFontBytes(file) {
  if (!fontLoading.has(file)) {
    fontLoading.set(file, fetch(new URL("./lib/fonts/" + file, import.meta.url)).then(async r => {
      if (!r.ok) throw new Error("font " + file);
      const u = new Uint8Array(await r.arrayBuffer());
      fontBytes.set(file, u);
      return u;
    }));
  }
  return fontLoading.get(file);
}
const faceDone = new Set();
export async function ensureFace(family, b, i) {
  const key = fontKey(family, !!b, !!i);
  if (faceDone.has(key)) return;
  faceDone.add(key);
  try {
    const buf = (await loadFontBytes(FONT_FILES[key])).slice().buffer;
    const ff = new FontFace(FAMILY[family], buf, { weight: b ? "700" : "400", style: i ? "italic" : "normal" });
    await ff.load();
    document.fonts.add(ff);
  } catch (e) { console.error(e); faceDone.delete(key); }
}
export const ensureFacesFor = ov => Promise.all((ov || []).filter(o => o.t === "text" && o.text).map(o => ensureFace(o.font, o.b, o.i)));

let kitP = null;
export const getFontkit = () => (kitP ||= import("./lib/fontkit.esm.js").then(m => m.default));

// ───────── obrazy wstawione przez użytkownika ─────────
const imgStore = new Map(); // id → { bytes, url, el }
let idSeq = 0;
const newId = () => "o" + Date.now().toString(36) + (++idSeq);
export const imageBytes = id => imgStore.get(id)?.bytes;
export const editIO = async () => ({ fontkit: await getFontkit(), loadFont: loadFontBytes, imageBytes });

// ───────── malowanie zmian na płótnie (eksport do JPG/PNG, podgląd, miniatury) ─────────
export async function paintOverlays(ctx, p, vp) {
  const ov = p.ov;
  if (!ov?.length) return;
  await ensureFacesFor(ov);
  for (const o of ov) if (o.t === "img") await imgEl(o.data);
  const cv = ctx.canvas;
  const px = (x, y) => vp.convertToViewportPoint(x, y);
  const aabb = (x0, y0, x1, y1) => {
    const q = [px(x0, y0), px(x1, y0), px(x0, y1), px(x1, y1)];
    const xs = q.map(a => a[0]), ys = q.map(a => a[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  // wycinki przesuwanych obrazów – zanim cokolwiek zostanie zakryte
  const cuts = new Map();
  for (const o of ov) {
    if (o.t !== "imgedit" || o.del) continue;
    const [l, t, r, b] = aabb(...o.bbox0);
    const w = Math.max(1, Math.round(r - l)), h = Math.max(1, Math.round(b - t));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(cv, Math.round(l), Math.round(t), w, h, 0, 0, w, h);
    cuts.set(o, c);
  }
  for (const o of ov) {
    if (o.t === "imgedit") {
      const [l, t, r, b] = aabb(...o.bbox0);
      ctx.fillStyle = "#fff";
      ctx.fillRect(Math.floor(l) - 1, Math.floor(t) - 1, Math.ceil(r - l) + 3, Math.ceil(b - t) + 3);
    } else if (o.t === "text" && o.cover) {
      const [l, t, r, b] = aabb(o.cover.x0, o.cover.y0, o.cover.x1, o.cover.y1);
      ctx.fillStyle = o.cover.color;
      ctx.fillRect(Math.floor(l) - 1, Math.floor(t) - 1, Math.ceil(r - l) + 3, Math.ceil(b - t) + 3);
    }
  }
  const scale = vp.scale;
  for (const o of ov) {
    if (o.t === "imgedit" && !o.del) {
      const [l, t, r, b] = aabb(...o.bbox);
      ctx.drawImage(cuts.get(o), l, t, r - l, b - t);
    } else if (o.t === "rect") {
      const [l, t, r, b] = aabb(o.x0, o.y0, o.x1, o.y1);
      ctx.globalAlpha = o.alpha ?? 1; ctx.fillStyle = o.color; ctx.fillRect(l, t, r - l, b - t); ctx.globalAlpha = 1;
    } else if (o.t === "img") {
      const [l, t, r, b] = aabb(o.x0, o.y0, o.x1, o.y1);
      const el = await imgEl(o.data);
      if (el) ctx.drawImage(el, l, t, r - l, b - t);
    } else if (o.t === "text" && o.text) {
      const [ax, ay] = px(o.x, o.y);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(((vp.rotation - (o.rot || 0)) * Math.PI) / 180);
      ctx.fillStyle = o.color;
      ctx.textBaseline = "alphabetic";
      ctx.font = `${o.i ? "italic " : ""}${o.b ? "700 " : "400 "}${o.size * scale}px ${FAMILY[o.font]}`;
      o.text.split("\n").forEach((ln, k) => ctx.fillText(ln, 0, k * LINE * o.size * scale));
      ctx.restore();
    }
  }
}
async function imgEl(id) {
  const s = imgStore.get(id);
  if (!s) return null;
  if (!s.el) {
    s.el = new Image();
    s.el.src = s.url;
    try { await s.el.decode(); } catch { /* ignoruj */ }
  }
  return s.el;
}

// ───────── interfejs ─────────
export function initEdit(api) {
  const { t, toast } = api;
  let P = null, C = null, mode = "select", selId = null, scale = 1, stageW = 0, stageH = 0;
  let last = { ...DEFAULTS };
  let drag = null, editing = null;
  const layer = $("ovLayer"), stage = $("bigStage"), img = $("bigImg");
  const srcLibs = new Map(); // src → Promise<PDFDocument> (do wykrywania obrazów w pliku)
  const ctxCache = new Map();

  // ── kontekst strony: widok, teksty i obrazy ──
  async function pageCtx(p) {
    const key = [p.src, p.idx, p.rot].join("|");
    if (ctxCache.has(key)) return ctxCache.get(key);
    const pr = (async () => {
      const s = api.sources.get(p.src);
      const page = await s.pdf.getPage(p.idx + 1);
      const vp = page.getViewport({ scale: 1, rotation: (page.rotate + p.rot) % 360 });
      const c = { page, vp, items: null, imgs: null, key };
      return c;
    })();
    ctxCache.set(key, pr);
    if (ctxCache.size > 40) ctxCache.delete(ctxCache.keys().next().value);
    return pr;
  }
  async function loadItems(c) {
    if (c.items) return c.items;
    const tc = await c.page.getTextContent();
    c.items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const [a, b, , , e, f] = it.transform;
      const size = Math.hypot(a, b) || it.height || 12;
      const th = Math.atan2(b, a);
      const ux = Math.cos(th), uy = Math.sin(th), vx = -Math.sin(th), vy = Math.cos(th);
      const w = it.width;
      const corners = [[0, -0.24], [w, -0.24], [0, 0.95], [w, 0.95]].map(([du, dv]) => [e + ux * du + vx * dv * size, f + uy * du + vy * dv * size]);
      const xs = corners.map(q => q[0]), ys = corners.map(q => q[1]);
      let fam = "sans", bold = 0, ital = 0;
      try {
        const fo = c.page.commonObjs.has(it.fontName) ? c.page.commonObjs.get(it.fontName) : null;
        const nm = (fo?.name || tc.styles[it.fontName]?.fontFamily || "") + "";
        if (/bold|black|heavy|semibold/i.test(nm)) bold = 1;
        if (/italic|oblique/i.test(nm)) ital = 1;
        if (/times|serif(?!.*sans)|georgia|garamond|cambria|palatino|minion|book/i.test(nm) && !/sans/i.test(nm)) fam = "serif";
        if (/courier|mono|consolas|typewriter/i.test(nm)) fam = "mono";
      } catch { /* domyślna czcionka */ }
      c.items.push({ str: it.str, x: e, y: f, size, rot: (th * 180) / Math.PI, bbox: [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5, Math.max(...xs) + 0.5, Math.max(...ys) + 0.5], fam, bold, ital });
    }
    return c.items;
  }
  async function loadImgs(c, p) {
    if (c.imgs) return c.imgs;
    try {
      const s = api.sources.get(p.src);
      if (!srcLibs.has(p.src)) srcLibs.set(p.src, loadLib(s.bytes, s.password));
      const lib = await srcLibs.get(p.src);
      const leaf = lib.getPages()[p.idx].node;
      c.imgs = scanImages(lib, leaf).images.map(i => ({ k: i.k, bbox: i.bbox, kind: i.kind }));
    } catch (e) { console.error(e); c.imgs = []; }
    return c.imgs;
  }

  // ── układ ──
  function fit() {
    const box = $("bigBox");
    const bw = box.clientWidth, bh = box.clientHeight;
    if (!C || !bw || !bh) return false;
    const r = C.vp.width / C.vp.height;
    stageW = Math.min(bw, bh * r); stageH = stageW / r;
    stage.style.width = stageW + "px"; stage.style.height = stageH + "px";
    img.style.width = stageW + "px"; img.style.height = stageH + "px";
    scale = stageW / C.vp.width;
    return true;
  }
  const toPx = (x, y) => { const q = C.vp.convertToViewportPoint(x, y); return [q[0] * scale, q[1] * scale]; };
  const toPdf = (px, py) => C.vp.convertToPdfPoint(px / scale, py / scale);
  function boxPx(x0, y0, x1, y1) {
    const q = [toPx(x0, y0), toPx(x1, y0), toPx(x0, y1), toPx(x1, y1)];
    const xs = q.map(a => a[0]), ys = q.map(a => a[1]);
    const l = Math.min(...xs), t = Math.min(...ys);
    return { l, t, w: Math.max(...xs) - l, h: Math.max(...ys) - t };
  }
  const setBox = (el, b) => { el.style.left = b.l + "px"; el.style.top = b.t + "px"; el.style.width = b.w + "px"; el.style.height = b.h + "px"; };
  const find = id => P?.ov?.find(o => o.id === id);

  // ── odświeżanie ──
  async function refresh() {
    if (editing) return;
    const p = api.curPage();
    if (!p) { P = null; C = null; layer.textContent = ""; $("propBar").hidden = true; return; }
    const same = P && P.key === p.key;
    P = p;
    const c = await pageCtx(p);
    if (api.curPage() !== p) return;
    C = c;
    if (!same) { selId = null; if (editing) finishEdit(); }
    if (!fit()) return;
    if (mode === "select") await loadImgs(c, p);
    if (mode === "text") await loadItems(c);
    if (api.curPage() !== p) return;
    await ensureFacesFor(p.ov);
    build();
  }

  function build() {
    if (!P || !C || editing) return;
    layer.textContent = "";
    layer.className = "m-" + mode;
    const ov = P.ov || [];
    const add = (cls, id) => { const d = document.createElement("div"); d.className = "ov " + cls; if (id != null) d.dataset.id = id; layer.append(d); return d; };
    const fillRect = (o, r) => { const d = add("cover"); const b = boxPx(...r); setBox(d, { l: b.l - 1, t: b.t - 1, w: b.w + 2, h: b.h + 2 }); d.style.background = o; };
    // zakrycia
    for (const o of ov) {
      if (o.t === "imgedit") fillRect("#fff", o.bbox0);
      else if (o.t === "text" && o.cover) fillRect(o.cover.color, [o.cover.x0, o.cover.y0, o.cover.x1, o.cover.y1]);
    }
    // obrazy z pliku, których jeszcze nie ruszono (do zaznaczania)
    if (mode === "select" && C.imgs) {
      for (const im of C.imgs) {
        if (ov.some(o => o.t === "imgedit" && o.k === im.k)) continue;
        const d = add("hit imgsrc", "s:" + im.k);
        setBox(d, boxPx(...im.bbox));
        if (selId === "s:" + im.k) { d.classList.add("sel"); addHandle(d, "s:" + im.k); }
      }
    }
    for (const o of ov) {
      let d = null;
      if (o.t === "imgedit" && !o.del) {
        d = add("hit imgcut", o.id);
        const nb = boxPx(...o.bbox), ob = boxPx(...o.bbox0);
        setBox(d, nb);
        const kx = nb.w / Math.max(1, ob.w), ky = nb.h / Math.max(1, ob.h);
        d.style.backgroundImage = `url(${img.src})`;
        d.style.backgroundSize = `${stageW * kx}px ${stageH * ky}px`;
        d.style.backgroundPosition = `${-ob.l * kx}px ${-ob.t * ky}px`;
        d.style.backgroundRepeat = "no-repeat";
      } else if (o.t === "rect") {
        d = add("hit", o.id);
        setBox(d, boxPx(o.x0, o.y0, o.x1, o.y1));
        d.style.background = o.color; d.style.opacity = o.alpha ?? 1;
      } else if (o.t === "img") {
        d = document.createElement("img");
        d.className = "ov hit"; d.dataset.id = o.id; d.src = imgStore.get(o.data)?.url || ""; d.draggable = false;
        layer.append(d);
        setBox(d, boxPx(o.x0, o.y0, o.x1, o.y1));
      } else if (o.t === "text" && (o.text || o._fresh || editing?.id === o.id)) {
        d = add("hit ovtext", o.id);
        styleText(d, o);
        d.textContent = o.text;
      }
      if (d && selId === o.id) { d.classList.add("sel"); if (o.t !== "text") addHandle(d, o.id); }
    }
    // teksty z pliku – tylko w trybie „Tekst”
    if (mode === "text" && C.items) {
      C.items.forEach((it, n) => {
        const d = add("txhit", "t:" + n);
        setBox(d, boxPx(...it.bbox));
      });
    }
    buildProps();
  }

  function styleText(d, o) {
    d.style.fontFamily = FAMILY[o.font] + ", sans-serif";
    d.style.fontWeight = o.b ? "700" : "400";
    d.style.fontStyle = o.i ? "italic" : "normal";
    d.style.fontSize = o.size * scale + "px";
    d.style.lineHeight = String(LINE);
    d.style.color = o.color;
    const [ax, ay] = toPx(o.x, o.y);
    d.style.left = ax + "px"; d.style.top = ay + "px";
    d.style.transform = `rotate(${C.vp.rotation - (o.rot || 0)}deg) translateY(${-ASC * o.size * scale}px)`;
  }
  function addHandle(d, id) {
    const h = document.createElement("i");
    h.className = "rh"; h.dataset.h = id;
    h.style.right = "-8px"; h.style.bottom = "-8px";
    d.append(h);
  }

  // ── pasek właściwości ──
  function buildProps() {
    const bar = $("propBar");
    bar.textContent = "";
    const o = find(selId);
    const isSrcImg = selId && selId.startsWith("s:");
    if (!o && !isSrcImg) { bar.hidden = true; return; }
    bar.hidden = false;
    const mk = (tag, props = {}, kids = []) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
    const del = mk("button", { title: t("pDelete"), innerHTML: '<svg><use href="#i-trash"/></svg>' });
    del.onclick = () => deleteSel();
    if (o?.t === "text") {
      const fs = mk("select", { title: t("pFont") }, [["sans", "pSans"], ["serif", "pSerif"], ["mono", "pMono"]].map(([v, k]) => mk("option", { value: v, textContent: t(k) })));
      fs.value = o.font;
      fs.onchange = async () => { await ensureFace(fs.value, o.b, o.i); upd(o, { font: fs.value }); };
      const sz = mk("input", { type: "number", min: 4, max: 400, step: 1, value: Math.round(o.size * 10) / 10, title: t("pSize") });
      sz.onchange = () => upd(o, { size: Math.max(4, Math.min(400, +sz.value || o.size)) });
      const b = mk("button", { textContent: "B", title: t("pBold"), className: o.b ? "on" : "" }); b.style.fontWeight = "700";
      b.onclick = async () => { await ensureFace(o.font, !o.b, o.i); upd(o, { b: o.b ? 0 : 1 }); };
      const i = mk("button", { textContent: "I", title: t("pItalic"), className: o.i ? "on" : "" }); i.style.fontStyle = "italic";
      i.onclick = async () => { await ensureFace(o.font, o.b, !o.i); upd(o, { i: o.i ? 0 : 1 }); };
      const col = mk("input", { type: "color", value: o.color, title: t("pColor") });
      col.oninput = () => { o.color = col.value; const d = layer.querySelector(`[data-id="${o.id}"]`); if (d) d.style.color = o.color; };
      col.onchange = () => upd(o, { color: col.value });
      bar.append(fs, sz, b, i, col, del);
    } else if (o?.t === "rect") {
      const sw = (c, a, title) => { const bt = mk("button", { className: "sw" + (o.color === c && (o.alpha ?? 1) === a ? " on" : ""), title }); bt.style.background = c; bt.onclick = () => upd(o, { color: c, alpha: a }); return bt; };
      const col = mk("input", { type: "color", value: o.color, title: t("pColor") });
      col.onchange = () => upd(o, { color: col.value });
      bar.append(sw("#ffeb3b", 0.4, t("pHighlight")), sw("#ffffff", 1, t("pWhite")), sw("#000000", 1, t("pBlack")), col, del);
    } else {
      bar.append(del);
    }
  }
  function upd(o, patch) { api.pushUndo(); Object.assign(o, patch); api.changed(); build(); }

  // ── zaznaczanie, usuwanie ──
  function select(id) { selId = id; build(); }
  function ensureImgEdit(id) {
    if (id.startsWith("ie:") || !id.startsWith("s:")) return find(id);
    const k = +id.slice(2);
    let o = P.ov?.find(x => x.t === "imgedit" && x.k === k);
    if (!o) {
      const im = C.imgs.find(x => x.k === k);
      o = { id: "ie:" + k, t: "imgedit", k, bbox0: [...im.bbox], bbox: [...im.bbox] };
      (P.ov ||= []).push(o);
    }
    return o;
  }
  function deleteSel() {
    if (!selId || !P) return false;
    api.pushUndo();
    if (selId.startsWith("s:")) { const o = ensureImgEdit(selId); o.del = true; }
    else {
      const o = find(selId);
      if (!o) return false;
      if (o.t === "imgedit") o.del = true;
      else if (o.t === "text" && o.cover) o.text = "";
      else P.ov = P.ov.filter(x => x !== o);
    }
    selId = null;
    api.changed(); build();
    return true;
  }

  // ── tryby ──
  function setMode(m) {
    if (editing) finishEdit();
    mode = m;
    for (const b of document.querySelectorAll("#modeBar .mode")) b.classList.toggle("on", b.dataset.mode === m);
    if (m === "image") { $("imgFile").value = ""; $("imgFile").click(); mode = "select"; for (const b of document.querySelectorAll("#modeBar .mode")) b.classList.toggle("on", b.dataset.mode === "select"); }
    else if (m !== "select") selId = null;
    refresh();
  }
  for (const b of document.querySelectorAll("#modeBar .mode")) b.onclick = () => setMode(b.dataset.mode);

  // ── wstawianie obrazu ──
  $("imgFile").onchange = async e => {
    const f = e.target.files?.[0];
    if (!f || !P || !C) return;
    try {
      let bytes = new Uint8Array(await f.arrayBuffer());
      if (!imageKind(bytes)) { // inny format → PNG przez płótno
        const bmp = await createImageBitmap(new Blob([bytes]));
        const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        bytes = new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/png"))).arrayBuffer());
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: imageKind(bytes) === "jpg" ? "image/jpeg" : "image/png" }));
      const probe = new Image(); probe.src = url; await probe.decode();
      const id = newId();
      imgStore.set(id, { bytes, url, el: probe });
      // środek widocznej strony, szerokość ≈ 1/3 strony
      const w = stageW * 0.33, h = w * probe.naturalHeight / probe.naturalWidth;
      const l = (stageW - w) / 2, tp = (stageH - h) / 2;
      const a = toPdf(l, tp + h), b2 = toPdf(l + w, tp);
      const o = { id: newId(), t: "img", data: id, x0: Math.min(a[0], b2[0]), y0: Math.min(a[1], b2[1]), x1: Math.max(a[0], b2[0]), y1: Math.max(a[1], b2[1]) };
      api.pushUndo();
      (P.ov ||= []).push(o);
      selId = o.id;
      api.changed(); build();
    } catch (err) { console.error(err); toast(t("imgPickFail"), 4000); }
  };

  // ── tekst: edycja w miejscu ──
  function startEdit(o) {
    const d = layer.querySelector(`[data-id="${o.id}"]`);
    if (!d) return;
    editing = { id: o.id, o, fresh: !!o._fresh, before: o.text, pushed: !!o._fresh };
    delete o._fresh;
    d.classList.add("editing");
    try { d.contentEditable = "plaintext-only"; } catch { d.contentEditable = "true"; }
    if (d.contentEditable !== "plaintext-only") d.contentEditable = "true";
    d.focus();
    const r = document.createRange(); r.selectNodeContents(d);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    d.oninput = () => {
      if (!editing.pushed) { editing.pushed = true; api.pushUndo(); }
      o.text = d.innerText.replace(/\n$/, "");
    };
    d.onblur = () => finishEdit();
    d.onkeydown = ev => { if (ev.key === "Escape") { ev.preventDefault(); d.blur(); } ev.stopPropagation(); };
  }
  function finishEdit() {
    if (!editing) return;
    const { o } = editing;
    editing = null;
    const d = layer.querySelector(`[data-id="${o.id}"]`);
    if (d) { d.onblur = null; d.classList.remove("editing"); d.contentEditable = "false"; }
    const text = (d ? d.innerText : o.text).replace(/\n$/, "");
    o.text = text;
    if (!text && !o.cover) { P.ov = P.ov.filter(x => x !== o); if (selId === o.id) selId = null; }
    api.changed();
    build();
  }

  // ── obsługa wskaźnika ──
  const pt = e => { const r = layer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  layer.addEventListener("pointerdown", async e => {
    if (!P || !C || e.button > 0) return;
    if (editing && !e.target.closest(".editing")) finishEdit();
    else if (editing) return; // klik w edytowanym tekście
    const [px, py] = pt(e);
    const handle = e.target.closest(".rh");
    const el = e.target.closest(".ov[data-id]");
    const id = handle ? handle.dataset.h : el?.dataset.id;

    // uchwyt zmiany rozmiaru
    if (handle) {
      e.preventDefault();
      beginDrag(e, "resize", id, px, py);
      return;
    }
    // istniejący obiekt
    if (el && el.classList.contains("hit")) {
      e.preventDefault();
      const o = find(id);
      if (mode === "text" && o?.t === "text") { select(id); startEdit(o); return; }
      select(id);
      beginDrag(e, "move", id, px, py);
      return;
    }
    // tekst z pliku
    if (mode === "text") {
      const tx = el?.dataset.id?.startsWith("t:") ? C.items[+el.dataset.id.slice(2)] : null;
      e.preventDefault();
      api.pushUndo();
      let o;
      if (tx) {
        const bb = boxPx(...tx.bbox);
        const col = sample(bb);
        o = { id: newId(), t: "text", x: tx.x, y: tx.y, size: Math.round(tx.size * 10) / 10, font: tx.fam, b: tx.bold, i: tx.ital, color: col.fg, text: tx.str, rot: tx.rot, _fresh: true,
          cover: { x0: tx.bbox[0], y0: tx.bbox[1], x1: tx.bbox[2], y1: tx.bbox[3], color: col.bg } };
        await ensureFace(o.font, o.b, o.i);
        toast(t("editHintCover"), 7000);
      } else {
        // nowy tekst: lewy górny róg pola w klikniętym miejscu
        const size = last.size;
        const a = toPdf(px, py + ASC * size * scale);
        o = { id: newId(), t: "text", x: a[0], y: a[1], size, font: last.font, b: last.b, i: last.i, color: last.color, text: "", rot: C.vp.rotation, _fresh: true };
        await ensureFace(o.font, o.b, o.i);
      }
      (P.ov ||= []).push(o);
      selId = o.id;
      api.changed();
      build();
      startEdit(o);
      return;
    }
    // prostokąt
    if (mode === "rect") {
      e.preventDefault();
      const o = { id: newId(), t: "rect", x0: 0, y0: 0, x1: 0, y1: 0, color: "#ffeb3b", alpha: 0.4 };
      const a = toPdf(px, py);
      o.x0 = o.x1 = a[0]; o.y0 = o.y1 = a[1];
      api.pushUndo();
      (P.ov ||= []).push(o);
      selId = o.id;
      build();
      beginDrag(e, "draw", o.id, px, py, a);
      return;
    }
    // puste miejsce
    if (selId) select(null);
  });

  function sample(bb) {
    const out = { bg: "#ffffff", fg: last.color };
    try {
      if (!img.naturalWidth) return out;
      const k = img.naturalWidth / stageW;
      const c = document.createElement("canvas");
      const x = Math.max(0, Math.floor((bb.l - 2) * k)), y = Math.max(0, Math.floor((bb.t - 2) * k));
      const w = Math.min(img.naturalWidth - x, Math.ceil((bb.w + 4) * k)), h = Math.min(img.naturalHeight - y, Math.ceil((bb.h + 4) * k));
      if (w < 2 || h < 2) return out;
      c.width = w; c.height = h;
      const cx = c.getContext("2d", { willReadFrequently: true });
      cx.drawImage(img, x, y, w, h, 0, 0, w, h);
      const d = cx.getImageData(0, 0, w, h).data;
      const rgb = (i) => [d[i], d[i + 1], d[i + 2]];
      // tło: najczęstszy kolor na obwodzie pola; tekst: najciemniejszy punkt w środku
      const cnt = new Map();
      const edge = (xx, yy) => { const i = (yy * w + xx) * 4; const key = (d[i] >> 3) + "," + (d[i + 1] >> 3) + "," + (d[i + 2] >> 3); const v = cnt.get(key) || { n: 0, c: rgb(i) }; v.n++; cnt.set(key, v); };
      for (let xx = 0; xx < w; xx++) { edge(xx, 0); edge(xx, h - 1); }
      for (let yy = 0; yy < h; yy++) { edge(0, yy); edge(w - 1, yy); }
      let best = null; for (const v of cnt.values()) if (!best || v.n > best.n) best = v;
      const hex = a => "#" + a.map(v => v.toString(16).padStart(2, "0")).join("");
      if (best) out.bg = hex(best.c);
      let dark = 999, dc = null;
      for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l < dark) { dark = l; dc = rgb(i); } }
      if (dc) out.fg = hex(dc);
    } catch { /* domyślne kolory */ }
    return out;
  }

  function beginDrag(e, kind, id, px, py, anchor) {
    drag = { kind, id, px, py, pid: e.pointerId, moved: false, anchor, start: null, pushed: kind === "draw" };
    layer.setPointerCapture?.(e.pointerId);
  }
  layer.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const [px, py] = pt(e);
    const dx = px - drag.px, dy = py - drag.py;
    if (!drag.moved && Math.hypot(dx, dy) < 3 && drag.kind !== "draw") return;
    if (!drag.moved) {
      drag.moved = true;
      if (!drag.pushed) { api.pushUndo(); drag.pushed = true; }
      // obraz z pliku: dopiero teraz powstaje wpis o zmianie
      if (drag.id.startsWith("s:")) { const o = ensureImgEdit(drag.id); drag.id = o.id; selId = o.id; build(); }
      const o = find(drag.id);
      drag.start = o ? JSON.parse(JSON.stringify(o)) : null;
    }
    const o = find(drag.id);
    if (!o || !drag.start) return;
    const s = drag.start;
    const p0 = toPdf(drag.px, drag.py), p1 = toPdf(px, py);
    const ddx = p1[0] - p0[0], ddy = p1[1] - p0[1];
    if (drag.kind === "move") {
      if (o.t === "text") { o.x = s.x + ddx; o.y = s.y + ddy; }
      else if (o.t === "imgedit") o.bbox = [s.bbox[0] + ddx, s.bbox[1] + ddy, s.bbox[2] + ddx, s.bbox[3] + ddy];
      else { o.x0 = s.x0 + ddx; o.x1 = s.x1 + ddx; o.y0 = s.y0 + ddy; o.y1 = s.y1 + ddy; }
    } else if (drag.kind === "draw") {
      o.x1 = drag.anchor[0] + ddx; o.y1 = drag.anchor[1] + ddy;
    } else if (drag.kind === "resize") {
      // narożnik (x1, y0) w układzie PDF; obrazy zachowują proporcje
      if (o.t === "imgedit" || o.t === "img") {
        const b = o.t === "imgedit" ? s.bbox : [s.x0, s.y0, s.x1, s.y1];
        const w0 = b[2] - b[0], h0 = b[3] - b[1];
        let w = Math.max(6, w0 + ddx), h = h0 * (w / w0);
        const nb = [b[0], b[3] - h, b[0] + w, b[3]];
        if (o.t === "imgedit") o.bbox = nb; else [o.x0, o.y0, o.x1, o.y1] = nb;
      } else { o.x1 = s.x1 + ddx; o.y0 = s.y0 + ddy; }
    }
    liveUpdate(o);
  });
  function liveUpdate(o) {
    const d = layer.querySelector(`[data-id="${o.id}"]`);
    if (!d) return;
    if (o.t === "text") styleText(d, o);
    else if (o.t === "rect") setBox(d, boxPx(o.x0, o.y0, o.x1, o.y1));
    else if (o.t === "img") setBox(d, boxPx(o.x0, o.y0, o.x1, o.y1));
    else if (o.t === "imgedit") {
      const nb = boxPx(...o.bbox), ob = boxPx(...o.bbox0);
      setBox(d, nb);
      const kx = nb.w / Math.max(1, ob.w), ky = nb.h / Math.max(1, ob.h);
      d.style.backgroundSize = `${stageW * kx}px ${stageH * ky}px`;
      d.style.backgroundPosition = `${-ob.l * kx}px ${-ob.t * ky}px`;
    }
  }
  const endDrag = e => {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const d = drag; drag = null;
    if (d.kind === "draw") {
      const o = find(d.id);
      if (o && Math.abs(o.x1 - o.x0) < 3 && Math.abs(o.y1 - o.y0) < 3) { P.ov = P.ov.filter(x => x !== o); selId = null; }
    }
    if (d.moved || d.kind === "draw") { api.changed(); build(); }
  };
  layer.addEventListener("pointerup", endDrag);
  layer.addEventListener("pointercancel", endDrag);
  layer.addEventListener("dblclick", e => {
    const el = e.target.closest(".ov[data-id]");
    const o = el && find(el.dataset.id);
    if (o?.t === "text" && !editing) { select(o.id); startEdit(o); }
  });

  addEventListener("resize", () => { if (fit()) build(); });

  return {
    refresh, hasSel: () => !!selId && !editing, deleteSel,
    editing: () => !!editing,
    resetPage: () => { selId = null; },
    fit,
    /** Po zmianie obrazu w tle (np. obrót) trzeba przebudować pola. */
    rebuild: () => { if (C && fit()) build(); },
  };
}
