import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as lib from '../web/lib/pdf-lib.esm.min.js';
import * as x from '../web/pdfextra.js';
import { TOOLS } from '../web/i18n-tools.js';
import fontkit from '../web/lib/fontkit.esm.js';

const io = { fontkit, loadFont: f => readFile(new URL('../web/lib/fonts/' + f, import.meta.url)) };
const make = async (...sizes) => { const d = await lib.PDFDocument.create(); sizes.forEach(([w, h, r = 0], i) => { const p = d.addPage([w, h]); p.drawText('P' + (i + 1), { x: 30, y: 40, size: 20 }); p.setRotation(lib.degrees(r)); }); return d; };
const again = async d => lib.PDFDocument.load(await d.save());

test('przycinanie liczy marginesy tak, jak stronę widać', async () => {
  let d = await make([300, 400], [300, 400, 90], [300, 400]);
  assert.equal(x.cropPages(d, () => ({ t: 10, r: 20, b: 30, l: 40 }), new Set([0, 1])), 2);
  d = await again(d);
  const b = d.getPages().map(p => { const c = p.getCropBox(); return [c.x, c.y, c.width, c.height]; });
  assert.deepEqual(b, [[40, 30, 240, 360], [10, 40, 260, 340], [0, 0, 300, 400]]);
  assert.equal(x.cropPages(d, () => ({ t: 390, r: 0, b: 30, l: 0 })), 0);
});
test('rozmiar kartki zachowuje orientację', async () => {
  let d = await make([300, 400], [400, 300], [300, 400, 90]);
  x.resizePages(d, 'a4'); d = await again(d);
  assert.deepEqual(d.getPages().map(p => [Math.round(p.getWidth()), Math.round(p.getHeight())]), [[595, 842], [842, 595], [595, 842]]);
});
test('kilka stron na kartce i broszura', async () => {
  const d = await make([300, 400], [300, 400, 90], [300, 400], [300, 400], [300, 400]);
  const n = await again(await x.nUp(d, { per: 4, sheet: 'a4', border: true }));
  assert.equal(n.getPageCount(), 2); assert.equal(Math.round(n.getPage(0).getWidth()), 595);
  const b = await again(await x.nUp(await make([300, 400], [300, 400], [300, 400], [300, 400], [300, 400]), { sheet: 'a4', booklet: true }));
  assert.equal(b.getPageCount(), 4); assert.equal(Math.round(b.getPage(0).getWidth()), 842);
  assert.deepEqual(x.bookletOrder(4), [[3, 0], [1, 2]]);
  assert.deepEqual(x.bookletOrder(5), [[-1, 0], [1, -1], [-1, 2], [3, 4]]);
});
test('wtopienie formularza usuwa pola i zostawia odnośniki', async () => {
  let d = await make([300, 400]); const p = d.getPage(0);
  const f = d.getForm().createTextField('a'); f.setText('Tekst'); f.addToPage(p, { x: 20, y: 100, width: 100, height: 20 });
  p.node.addAnnot(d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10] })));
  d = await again(d); assert.equal(x.flatten(d), 1); d = await again(d);
  assert.equal(d.getForm().getFields().length, 0); assert.equal(d.getPage(0).node.Annots().size(), 1);
  assert.ok(d.getPage(0).node.Resources().lookup(lib.PDFName.of('XObject')).keys().length === 1);
});
test('szarości, nagłówek i strona bez treści', async () => {
  const d = await make([300, 400], [300, 400, 270]); d.addPage([200, 200]);
  x.grayPages(d); let png = 0;
  await x.headerFooter(d, { top: 'Zażółć {f} {d}', bottom: '{n} / {t}', align: 'r', size: 10, date: '25.12.2026', file: 'plik', io, png: () => { png++; throw new Error(); } });
  assert.equal(png, 0); assert.equal((await again(d)).getPageCount(), 3);
  await x.nUp(await again(await lib.PDFDocument.create().then(e => { e.addPage([100, 100]); return e; })), { per: 2, sheet: 'a4' }).then(o => o.save());
});
test('kolejność stron i szukanie treści', () => {
  assert.deepEqual(x.reorder(5, 'reverse'), [4, 3, 2, 1, 0]);
  assert.deepEqual(x.reorder(5, 'interleave'), [0, 3, 1, 4, 2]);
  assert.deepEqual(x.reorder(6, 'interleaveRev'), [0, 5, 1, 4, 2, 3]);
  assert.deepEqual(x.reorder(5, 'oddEven'), [0, 2, 4, 1, 3]);
  const w = 100, h = 200, a = new Uint8ClampedArray(w * h * 4).fill(255);
  assert.equal(x.contentBox(a, w, h), null);
  for (let y = 20; y < 40; y++) for (let k = 10; k < 30; k++) a[(y * w + k) * 4] = 0;
  const b = x.contentBox(a, w, h); assert.deepEqual([b.l, b.t, b.r, b.b], [0.1, 0.1, 0.7, 0.8]);
});
test('wszystkie języki mają komplet tekstów', () => {
  for (const [c, d] of Object.entries(TOOLS)) for (const [k, v] of Object.entries(d)) assert.ok(v, c + ' ' + k);
});
