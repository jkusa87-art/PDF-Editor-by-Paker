// Porównywanie dwóch PDF i zamiana na Worda: odczyt strony, układ, zapis .docx, różnice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {}; globalThis.ImageData ??= class {}; // pdf.js bez przeglądarki
const lib = await import('../web/lib/pdf-lib.esm.min.js'), pdfjs = await import('../web/lib/pdfjs/pdf.min.mjs');
const fontkit = (await import('../web/lib/fontkit.esm.js')).default;
const { readPage, toWords, cleanChar } = await import('../web/pageread.js');
const { buildDocument, wordFont } = await import('../web/layout.js'), { writeDocx, zip } = await import('../web/docx.js');
const cmp = await import('../web/compare.js');
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../web/lib/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

/** draw(page, text(x, y, size, napis, o), i) – y od góry kartki. */
async function pages(draw, count = 1, size = [595, 842]) {
  const d = await lib.PDFDocument.create(); d.registerFontkit(fontkit);
  const f = {}; for (const [k, n] of [['n', 'Arimo_400Regular'], ['b', 'Arimo_700Bold']]) f[k] = await d.embedFont(await readFile(new URL(`../web/lib/fonts/${n}.ttf`, import.meta.url)), { subset: true });
  for (let i = 0; i < count; i++) { const p = d.addPage(size); draw(p, (x, y, s, str, o = {}) => p.drawText(str, { x, y: size[1] - y, size: s, font: o.bold ? f.b : f.n, color: o.color }), i, f); }
  const pdf = await pdfjs.getDocument({ data: await d.save(), verbosity: 0 }).promise, out = [];
  for (let i = 1; i <= count; i++) out.push(await readPage(await pdf.getPage(i), pdfjs.OPS));
  await pdf.loadingTask.destroy();
  return out;
}
function unzip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out = {}; let o = 0;
  while (v.getUint32(o, true) === 0x04034b50) { const m = v.getUint16(o + 8, true), c = v.getUint32(o + 18, true), n = v.getUint16(o + 26, true), name = new TextDecoder().decode(b.subarray(o + 30, o + 30 + n)), raw = b.subarray(o + 30 + n, o + 30 + n + c); out[name] = new TextDecoder().decode(m ? inflateRawSync(raw) : raw); o += 30 + n + c; }
  return out;
}
const text = xml => xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '');
const word = async (p, o = { keepPages: true }) => { const files = unzip(await writeDocx(buildDocument(p, o), { ...o, title: 'A & B', lang: 'pl' })); const x = files['word/document.xml']; assert.doesNotMatch(x + files['word/numbering.xml'], /="(NaN|undefined|Infinity)/); for (const f of Object.values(files)) { const open = (f.match(/<w:p[ >]/g) || []).length, close = (f.match(/<\/w:p>/g) || []).length; assert.equal(open, close); } return { files, x, t: text(x) }; };
const L = ['Umowa zostaje zawarta na czas nieokreślony i może zostać', 'wypowiedziana przez każdą ze stron z zachowaniem okresu', 'wypowiedzenia, żółć.'];

test('litery mają miejsce, kolor i krój', async () => {
  const [p] = await pages((_, t) => { t(50, 100, 12, 'Zażółć gęślą'); t(50, 130, 12, 'Czerwony', { bold: true, color: lib.rgb(1, 0, 0) }); });
  const { words } = toWords(p.chars);
  assert.deepEqual(words.map(w => w.str), ['Zażółć', 'gęślą', 'Czerwony']);
  assert.ok(Math.abs(words[0].x0 - 50) < 0.5 && Math.abs(words[0].y - 100) < 0.5);
  assert.equal(words[2].chars[0].color, '#ff0000'); assert.equal(words[2].chars[0].font.bold, true);
  assert.equal(cleanChar('\ufb01'), 'fi'); assert.equal(cleanChar('\uf0b7'), '•');
});
test('akapit, nagłówek, lista i tabela trafiają do Worda', async () => {
  const p = await pages((pg, t) => {
    t(60, 80, 20, 'Tytuł dokumentu', { bold: true });
    L.forEach((s, i) => t(60, 120 + i * 15, 11, s));
    ['1.', '2.', '3.'].forEach((n, i) => { t(60, 200 + i * 18, 11, n); t(80, 200 + i * 18, 11, 'punkt ' + 'abc'[i]); });
    for (let i = 0; i <= 2; i++) pg.drawLine({ start: { x: 60, y: 842 - 300 - i * 24 }, end: { x: 360, y: 842 - 300 - i * 24 } });
    for (let i = 0; i <= 2; i++) pg.drawLine({ start: { x: 60 + i * 150, y: 842 - 300 }, end: { x: 60 + i * 150, y: 842 - 348 } });
    t(66, 316, 11, 'Nazwa'); t(216, 316, 11, 'Cena'); t(66, 340, 11, 'Dysk'); t(216, 340, 11, '299,00');
  });
  const { files, x, t } = await word(p);
  assert.match(t, /Umowa zostaje zawarta na czas nieokreślony i może zostać wypowiedziana przez każdą ze stron z zachowaniem okresu wypowiedzenia, żółć\.\n/);
  assert.match(x, /w:val="Heading1"/); assert.equal((x.match(/<w:numPr>/g) || []).length, 3); assert.match(files['word/numbering.xml'], /w:val="%1\."/);
  assert.equal((x.match(/<w:tc>/g) || []).length, 4); assert.match(x, /<w:top w:val="single"/);
  assert.match(files['docProps/core.xml'], /A &amp; B/);
});
test('dwie kolumny czyta się po kolei, a powtarzane stopki idą do stopki', async () => {
  const p = await pages((_, t, i) => {
    for (let k = 0; k < 12; k++) { t(50, 160 + k * 14, 10, `lewy wiersz numer ${k} strony i trochę dalszego tekstu`); t(320, 160 + k * 14, 10, `prawy wiersz numer ${k} strony i trochę dalszego tekstu`); }
    t(270, 810, 9, `Strona ${i + 1}`);
  }, 3);
  const { files, x, t } = await word(p);
  assert.ok(t.indexOf('lewy wiersz numer 11') < t.indexOf('prawy wiersz numer 0')); assert.match(x, /w:num="2"/);
  assert.match(files['word/footer1.xml'], /Strona .* PAGE /s); assert.doesNotMatch(t, /Strona 2/);
});
test('ZIP ma poprawne sumy i nazwy czcionek są z Worda', async () => {
  assert.deepEqual(unzip(await zip([{ name: 'a.txt', data: 'x'.repeat(500) }, { name: 'b.txt', data: '' }])), { 'a.txt': 'x'.repeat(500), 'b.txt': '' });
  assert.equal(wordFont({ name: 'TimesNewRomanPS-BoldMT' }).name, 'Times New Roman'); assert.equal(wordFont({ name: 'Calibri-Bold' }).name, 'Calibri');
  assert.equal(wordFont({ name: 'CIDFont+F1' }).name, 'Arial'); assert.equal(wordFont({ name: 'XyzSerif', serif: true }).name, 'Times New Roman');
});
const diff = async (a, b, o) => { const A = cmp.docWords(a, o), B = cmp.docWords(b, o), r = cmp.diffWords(A, B), s = (W, [x, y]) => W.slice(x, y).map(w => w.str).join(' '); return { A, B, ...r, list: r.changes.map(c => [s(A, c.a), s(B, c.b)]) }; };
test('porównanie znajduje zmianę, wstawkę i usunięcie', async () => {
  const doc = rows => pages((_, t) => rows.forEach((s, i) => t(50, 100 + i * 16, 11, s)));
  const a = await doc(['Cena wynosi 100 zł brutto.', 'Termin to 14 dni.', 'Gwarancja dwa lata.', 'Koniec umowy.']), b = await doc(['Cena wynosi 120 zł brutto.', 'Termin to 14 dni.', 'Koniec umowy.', 'Dopisane zdanie.']);
  const r = await diff(a, b);
  assert.deepEqual(r.list, [['100', '120'], ['Gwarancja dwa lata.', ''], ['', 'Dopisane zdanie.']]);
  assert.deepEqual((await diff(a, a)).list, []);
  assert.deepEqual((await diff(await doc(['Ala Ma Kota']), await doc(['ala ma kota']), { ignoreCase: true })).list, []);
  assert.equal(cmp.lineBoxes(r.A.slice(...r.changes[1].a)).length, 1);
});
test('wyraz przeniesiony do nowego wiersza to nie zmiana', async () => {
  const a = await pages((_, t) => { t(50, 100, 11, 'To jest wypowie-'); t(50, 114, 11, 'dzenie umowy.'); }), b = await pages((_, t) => { t(50, 100, 11, 'To jest'); t(50, 114, 11, 'wypowiedzenie umowy.'); });
  assert.deepEqual((await diff(a, b)).list, []);
});
test('duże teksty porównują się szybko i dokładnie', () => {
  const A = Array.from({ length: 40000 }, (_, i) => 'w' + (i * 7919 % 9000)), B = [...A]; B.splice(20000, 0, 'nowe', 'słowa'); B[35000] = 'inne'; B.splice(100, 3);
  const start = Date.now(), n = cmp.matchWords(A, B); assert.ok(n.length >= A.length - 6, n.length); assert.ok(n.every(([i, j]) => A[i] === B[j])); assert.ok(Date.now() - start < 15000);
});
test('strony łączą się w pary także po wstawieniu nowej', () => {
  const W = (list) => list.flatMap(([page, k]) => [0, 1, 2, 3].map(i => ({ page, k: k + i })));
  const A = W([[0, 'a'], [1, 'b']]), B = W([[0, 'a'], [1, 'x'], [2, 'b']]), pairs = cmp.matchWords(A.map(w => w.k), B.map(w => w.k));
  assert.deepEqual(cmp.pairPages(2, 3, A, B, pairs), [[0, 0], [-1, 1], [1, 2]]);
});
test('różnica obrazu: wykrywa zmianę, pomija szum i miejsca opisane w tekście', () => {
  const w = 120, h = 90, a = new Uint8ClampedArray(w * h * 4).fill(255), b = a.slice();
  for (let y = 30; y < 50; y++) for (let x = 40; x < 60; x++) { const i = (y * w + x) * 4; b[i] = b[i + 1] = 0; }
  const [r] = cmp.imageDiff(a, b, w, h); assert.ok(r[0] <= 40 && r[1] <= 30 && r[2] >= 60 && r[3] >= 50);
  assert.deepEqual(cmp.imageDiff(a, b, w, h, [[36, 26, 66, 56]]), []);
  const c = b.slice(4); const d = new Uint8ClampedArray(b.length).fill(255); d.set(c); assert.deepEqual(cmp.imageDiff(b, d, w, h), []); // przesunięcie o piksel
});
