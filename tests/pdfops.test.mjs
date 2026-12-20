import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as lib from '../web/lib/pdf-lib.esm.min.js';
import * as ops from '../web/pdfops.js';
import * as edits from '../web/editops.js';
import fontkit from '../web/lib/fontkit.esm.js';

const io = { fontkit, loadFont: file => readFile(new URL('../web/lib/fonts/' + file, import.meta.url)) };
const N = lib.PDFName.of;
const points = async () => {
  const d = await lib.PDFDocument.create();
  const a = d.addPage([300,400]), b = d.addPage([500,600]);
  a.drawText('ORIGINAL',{x:20,y:300,size:18});
  a.drawText('NEIGHBOR',{x:20,y:250,size:18});
  b.drawText('SECOND',{x:20,y:500,size:14});
  d.setTitle('QA fixture'); d.setAuthor('QA');
  const f=d.getForm(); const x=f.createTextField('first');
  x.setText('Before'); x.addToPage(a,{x:20,y:100,width:200,height:28});
  const y=f.createTextField('second'); y.setText('Other');y.addToPage(b,{x:20,y:100,width:200,height:28});
  const cb=f.createCheckBox('check');cb.addToPage(a,{x:20,y:60,width:20,height:20});
  return d.save();
};
const load = bytes => ops.loadLib(bytes);
const assemble = (bytes,list) => ops.assemble(list.map(([idx,rot=0,src='a'])=>({idx,rot,src})),async()=>({bytes}), 'a');
const content = (doc,page) => {
  const walk = obj => {
    obj=doc.context.lookup(obj);
    if(obj instanceof lib.PDFArray) return obj.asArray().map(walk).join('\n');
    return Buffer.from(lib.decodePDFRawStream(obj).decode()).toString('latin1');
  };
  return walk(page.node.get(N('Contents')));
};
const rectOf = field => {const r=field.acroField.getWidgets()[0].getRectangle();return [r.x,r.y,r.x+r.width,r.y+r.height]};

test('reorder, rotate, duplicate independently, keep metadata', async()=>{
  const d=await assemble(await points(),[[1],[0,90],[0],[0,270]]);
  assert.deepEqual(d.getPages().map(p=>p.getRotation().angle),[0,90,0,270]);
  assert.deepEqual(d.getPages().map(p=>p.getWidth()),[500,300,300,300]);
  assert.equal(d.getTitle(),'QA fixture');
  assert.equal(d.getAuthor(),'QA');
});
test('remove and extract pages: no orphan field from removed page',async()=>{
  const d=await assemble(await points(),[[0]]);
  assert.equal(d.getPageCount(),1);
  assert.deepEqual(d.getForm().getFields().map(x=>x.getName()).sort(),['check','first']);
  assert.equal(d.getForm().getTextField('first').getText(),'Before');
});
test('merge different sources and insert blank',async()=>{
  const bytes=await points(), blank=await ops.blankPdf(250,300);
  const d=await ops.assemble([{src:'a',idx:1,rot:0},{src:'b',idx:0,rot:0}],async src=>({bytes:src==='a'?bytes:blank}), 'a');
  assert.equal(d.getPageCount(),2); assert.equal(d.getPages()[1].getWidth(),250);
});
test('split ranges and invalid ranges',()=>{
  assert.deepEqual(ops.parseRanges('1-2, 4, 6-',7),[[0,1],[3],[5,6]]);
  for(const s of ['0','3-2','9','a']) assert.equal(ops.parseRanges(s,7),null);
});
test('change existing text without removing neighbor',async()=>{
  const d=await load(await points());
  const r={x0:19,y0:295,x1:120,y1:320,color:'#ffffff'};
  await edits.applyEdits(d,[{ov:[{t:'text',cover:r,x:20,y:300,size:18,font:'sans',color:'#000000',text:'Zażółć gęślą jaźń'}]},{ov:[]}],io);
  const result=await load(await ops.finish(d)); const stream=content(result,result.getPages()[0]);
  assert.ok(!stream.includes(Buffer.from('ORIGINAL').toString('hex').toUpperCase()));
  assert.ok(stream.includes(Buffer.from('NEIGHBOR').toString('hex').toUpperCase()));
  assert.ok(stream.includes('Tj'));
});
test('text form value persists and widget remains interactive, including Polish letters',async()=>{
  const d=await load(await points());const field=d.getForm().getTextField('first');
  await edits.applyEdits(d,[{ov:[{t:'text',fieldName:'first',fieldRect:rectOf(field),text:'Łódź ąćęłńóśźż'}]},{ov:[]}],io);
  const result=await load(await ops.finish(d));
  assert.equal(result.getForm().getTextField('first').getText(),'Łódź ąćęłńóśźż');
  assert.equal(result.getForm().getTextField('first').acroField.getWidgets().length,1);
  assert.equal(result.getForm().getTextField('second').getText(),'Other');
});
test('checkbox may be checked and unchecked, retains widget',async()=>{
  let d=await load(await points());
  for(const value of [true,false]){
    const field=d.getForm().getCheckBox('check');
    await edits.applyEdits(d,[{ov:[{t:'ink',fieldName:'check',fieldRect:rectOf(field),fieldChecked:value}]},{ov:[]}],io);
    d=await load(await ops.finish(d));assert.equal(d.getForm().getCheckBox('check').isChecked(),value);
  }
});
test('disconnected widget fails rather than silently discarding form changes',async()=>{
  const d=await load(await points());
  await assert.rejects(edits.applyEdits(d,[{ov:[{t:'text',fieldName:'second',fieldRect:[1,2,3,4],text:'Wrong page'}]}],io),/disconnected form field/);
});
test('password protection and explicit removal, wrong password rejected',async()=>{
  const plain=await load(await points()), encrypted=await ops.finish(plain,{password:'QA password'});
  await assert.rejects(ops.loadLib(encrypted,'wrong password'));
  const d=await ops.assemble([{src:'a',idx:0,rot:0}],async()=>({bytes:encrypted,password:'QA password'}),'a');
  const unlocked=await ops.finish(d);
  assert.equal((await load(unlocked)).getPageCount(),1);
});
test('page numbering and metadata',async()=>{
  const d=await load(await points()); await ops.addPageNumbers(d,{pos:'bc',format:'word',start:1,size:13,pageWord:'Strona {n} z {t} – Łódź',io});
  const result=await load(await ops.finish(d,{meta:{title:'Zmieniony tytuł',author:'Łukasz',subject:'QA',keywords:'PDF'}}));
  assert.equal(result.getTitle(),'Zmieniony tytuł');assert.equal(result.getAuthor(),'Łukasz');
  assert.equal(result.getPageCount(),2);
});
test('image conversion, watermark, reposition and delete image',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64');
  const bytes=await ops.imageToPdf(png,'png');
  const d=await load(bytes),p=d.getPages()[0];
  const images=edits.scanImages(d,p.node).images;
  assert.equal(images.length,1);
  assert.ok(edits.applyImageEdits(d,p.node,[{k:0,bbox:[20,20,110,110]}]));
  const moved=edits.scanImages(d,p.node).images[0].bbox;
  assert.ok(moved.every((v,i)=>Math.abs(v-[20,20,110,110][i])<0.05));
  assert.ok(edits.applyImageEdits(d,p.node,[{k:0,del:true}]));
  assert.equal(edits.scanImages(d,p.node).images.length,0);
  await ops.addWatermark(d,{png,ratio:1,size:30,angle:45,opacity:0.4,pages:null});
  const result=await load(await ops.finish(d)); assert.equal(edits.scanImages(result,result.getPages()[0].node).images.length,1);
});
test('form fields remain independent when merging files or duplicating a page',async()=>{
  const d=await assemble(await points(),[[0],[0,90],[0,0,'b'],[0,180,'b']]);
  assert.deepEqual(d.getPages().map(p=>p.getRotation().angle),[0,90,0,180]);
  const fields=d.getForm().getFields();
  assert.equal(fields.filter(f=>f instanceof lib.PDFTextField).length,4);
  assert.equal(fields.filter(f=>f instanceof lib.PDFCheckBox).length,4);
  assert.equal(new Set(fields.map(f=>f.getName())).size,8);
  const p=d.getPages()[1];
  const f=fields.find(f=>f instanceof lib.PDFTextField&&f.acroField.getWidgets()[0].P().tag===p.ref.tag);
  await edits.applyEdits(d,[{}, {ov:[{t:'text',fieldName:'first',fieldRect:rectOf(f),text:'Copy only'}]}],io);
  const q=await load(await ops.finish(d));
  assert.equal(q.getForm().getTextField('first').getText(),'Before');
  assert.equal(q.getForm().getTextField(f.getName()).getText(),'Copy only');
});

test('radio button selects export value by widget, including dotted field names',async()=>{
  const d=await lib.PDFDocument.create(), p=d.addPage([300,400]);
  const radio=d.getForm().createRadioGroup('survey.answer');
  radio.addOptionToPage('Yes',p,{x:20,y:200,width:20,height:20});
  radio.addOptionToPage('No',p,{x:20,y:150,width:20,height:20});
  radio.select('Yes');
  const w=radio.acroField.getWidgets()[1], r=w.getRectangle();
  await edits.applyEdits(d,[{ov:[{t:'ink',fieldName:'survey.answer',fieldOption:w.getOnValue().decodeText(),fieldChecked:true,
    fieldRect:[r.x,r.y,r.x+r.width,r.y+r.height]}]}],io);
  const reopened=await lib.PDFDocument.load(await d.save());
  assert.equal(reopened.getForm().getRadioGroup('survey.answer').getSelected(),'No');
});
test('choice and multiselect lists preserve valid values, reject unknown choices',async()=>{
  const d=await lib.PDFDocument.create(),p=d.addPage([300,400]),f=d.getForm();
  const combo=f.createDropdown('survey.choice');combo.addOptions(['Kraków','Łódź']);combo.addToPage(p,{x:10,y:280,width:150,height:25});
  const list=f.createOptionList('survey.list');list.addOptions(['A','B','C']);list.enableMultiselect();list.addToPage(p,{x:10,y:100,width:150,height:70});
  const ov=(field,fieldValues)=>{const r=field.acroField.getWidgets()[0].getRectangle();return {t:'text',fieldName:field.getName(),fieldValues,fieldRect:[r.x,r.y,r.x+r.width,r.y+r.height]}};
  await edits.applyEdits(d,[{ov:[ov(combo,['Łódź']),ov(list,['A','C'])]}],io);
  const out=await lib.PDFDocument.load(await d.save());
  assert.deepEqual(out.getForm().getDropdown('survey.choice').getSelected(),['Łódź']);
  assert.deepEqual(out.getForm().getOptionList('survey.list').getSelected(),['A','C']);
  await assert.rejects(edits.applyEdits(d,[{ov:[ov(combo,['UNKNOWN'])]}],io),/invalid choice/);
  assert.equal(combo.isEditable(),false);
});
test('raster redaction accepts only opaque unrotated black rectangles and masks every boundary pixel',()=>{
  const r={t:'rect',kind:'rect',fill:true,color:'#000000',x0:10.1,y0:20.9,x1:30.3,y1:40.2};
  assert.deepEqual(ops.redactionRects([r,{...r,rot:15},{...r,alpha:0.5},{...r,color:'#fff'},{...r,kind:'ellipse'}]),[[10.1,20.9,30.3,40.2]]);
  const calls=[], ctx={save(){},restore(){},fillRect(...a){calls.push(a)}};
  ops.maskPixels(ctx,{convertToViewportRectangle:([x,y,X,Y])=>[y,x,Y,X]},ops.redactionRects([r]));
  assert.deepEqual(calls,[[19,9,23,23]]);assert.equal(ctx.fillStyle,'#000');
});
test('raster export rebuilds pages from pixels only and preserves dimensions',async()=>{
  // 1×1 RGB PNG (black). The renderer is intentionally passed no source PDF objects.
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC','base64');
  const out=await ops.rasterCopy(2,async i=>({bytes:png,width:i?500:300,height:i?600:400}));
  const d=await lib.PDFDocument.load(out);
  assert.deepEqual(d.getPages().map(p=>p.getSize()),[{width:300,height:400},{width:500,height:600}]);
  for(const p of d.getPages()){
    assert.equal(p.node.Annots()?.size() ?? 0,0);
    const x=p.node.Resources().lookup(N('XObject')).entries();
    assert.equal(x.length,1);assert.equal(String(d.context.lookup(x[0][1]).dict.get(N('Subtype'))),'/Image');
  }
  assert.equal(d.catalog.get(N('Names')),undefined);assert.equal(d.catalog.get(N('AcroForm')),undefined);
  assert.equal(d.getTitle(),undefined);
});
