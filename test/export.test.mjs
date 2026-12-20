import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { PDFDocument } from 'pdf-lib';
import { createServer } from '../server.mjs';
import { layout, renderPdf } from '../render.mjs';
import {normalize,pdfFilename} from '../public/model.mjs';
import {readFormPdf} from '../editable-pdf.mjs';
import {currentCommit} from '../platform.mjs';

test('version endpoint reports the current repository commit',async t=>{
  const app=createServer(); app.listen(0,'127.0.0.1'); await once(app,'listening');
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const res=await fetch(`http://127.0.0.1:${app.address().port}/api/version`);
  assert.equal(res.status,200); assert.equal(res.headers.get('cache-control'),'no-store');
  assert.deepEqual(await res.json(),{gitCommit:await currentCommit()});
});

test('blank and filled forms retain A4; prefill and JSON produce identical one-page output', async t => {
  const app = createServer(); app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const endpoint = `http://127.0.0.1:${app.address().port}/api/pdf`;
  const asset = p => readFile(new URL(p, import.meta.url));
  const original = await asset('../assets/original.pdf');
  const blank=await PDFDocument.load(await (await fetch(endpoint)).arrayBuffer());
  assert.equal(blank.getPageCount(),1);
  assert.deepEqual(blank.getPage(0).getSize(),(await PDFDocument.load(original)).getPage(0).getSize());
  const sample = JSON.parse(await asset('../example.json'));
  sample.stampNames = ['小型印','普通日付印（欧文）','その他']; sample.postOffice='見本'; sample.otherName='臨時印';
  sample.diagram='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  sample.stampImage=sample.diagram; sample.stampSizeCm=4.5;
  const query = new URLSearchParams();
  for (const [k,v] of Object.entries(sample)) for (const item of [].concat(v)) query.append(k,item);
  const json = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sample)});
  assert.equal(json.status,200); assert.equal(json.headers.get('content-type'),'application/pdf');
  assert.ok(decodeURIComponent(json.headers.get('content-disposition')).endsWith('押印指示書-見本郵便局-切手展.pdf'));
  const pdf = Buffer.from(await json.arrayBuffer());
  const viaUrl = await fetch(endpoint+'?'+query); assert.equal(viaUrl.status,200);
  assert.deepEqual(Buffer.from(await viaUrl.arrayBuffer()),pdf);
  const doc = await PDFDocument.load(pdf), src=await PDFDocument.load(original);
  assert.equal(doc.getPageCount(),1); assert.deepEqual(doc.getPage(0).getSize(),src.getPage(0).getSize());
});

test('official postmark names reflow at normal type size, without losing text or neighbouring selections',()=>{
  const parts=['桜','の森','・','文化祭','ひかり',' A','記念','10'];
  const generatedName=length=>Array.from({length},(_,i)=>parts[i%parts.length]).join('').slice(0,length);
  for(const n of [64,128,256].map(generatedName)) {
    const ops=layout({smallName:n,otherName:n,stampNames:['小型印','その他'],impression:'記念押印',instructions:'備考',stampSizeCm:4.5,showExample:false});
    const runs=ops.filter(o=>o.type==='text' && o.text!=='備考');
    assert.equal(runs.map(o=>o.text).join(''),`風景印・普通日付印（和文）・普通日付印（欧文）・小型印（${n}）・手押し・押印機・その他（${n}）`);
    assert.ok(runs.every(o=>o.size===10.5 && o.x>=211 && o.x+o.w<=532.001));
    const rings=ops.filter(o=>o.type==='ellipse'); assert.equal(rings.length,3);
    assert.ok(runs.at(-1).y < rings.at(-1).cy && ops.filter(o=>o.type==='slice').every(o=>o.h>0 && o.y+o.h<842));
  }
});

test('fixed writing area rejects overflowing instructions instead of truncating them',()=>{
  assert.throws(()=>layout({instructions:'切手\n'.repeat(80)}),e=>e.notice?.key==='overflow');
});

const printedText=f=>layout({...f,showExample:false}).filter(o=>o.type==='text').map(o=>o.text).join('');
test('default filenames omit missing components, keep Unicode, and fit filesystem limits',()=>{
  const file=f=>pdfFilename(normalize(f));
  assert.equal(file({}),'押印指示書.pdf');
  assert.equal(file({postOffice:'見本'}),'押印指示書-見本郵便局.pdf');
  assert.equal(file({stampName:'切手/展'}),'押印指示書-切手_展.pdf');
  const long={postOffice:'見本',stampName:'記念'.repeat(120)};
  assert.ok(Buffer.byteLength(file(long))<=240);
  assert.notEqual(file(long),file({...long,stampName:long.stampName+'夏'}));
});
const plainChoices='風景印・普通日付印（和文）・普通日付印（欧文）・小型印・手押し・押印機・その他';
test('scenic postmarks use the optional post office without duplicating its suffix',()=>{
  for(const postOffice of ['見本','見本郵便局']) assert.equal(printedText({stampNames:['風景印'],postOffice}),plainChoices.replace('風景印','風景印（見本郵便局）'));
  assert.equal(printedText({stampNames:['風景印'],postOffice:'　'}),plainChoices);
  assert.equal(printedText({stampNames:['小型印'],postOffice:'見本'}),plainChoices+'取扱局：見本郵便局');
});
test('all seven labels stay on the sheet; only selected labels are circled and annotated',()=>{
  assert.equal(printedText({smallName:'以前の入力'}),plainChoices);
  assert.equal(layout({showExample:false}).filter(o=>o.type==='ellipse').length,0);
  const f={stampNames:['その他','小型印'],smallName:'　 ',otherName:'見本',showExample:false};
  assert.equal(printedText(f),plainChoices+'（見本）');
  const ops=layout(f), rings=ops.filter(o=>o.type==='ellipse');
  assert.equal(rings.length,2);
  for(const label of f.stampNames) {
    const run=ops.find(o=>o.type==='text' && o.text===label);
    assert.ok(rings.some(r=>Math.abs(r.cx-run.x-run.w/2)<0.001 && Math.abs(r.cy-run.y)<r.ry));
  }
});

test('both standard date stamps follow the scenic stamp and share its office annotation',()=>{
  const scenic='風景印', jp='普通日付印（和文）', roman='普通日付印（欧文）';
  const stampNames=['その他',roman,'小型印',jp,scenic];
  assert.equal(printedText({stampNames,postOffice:'見本'}),`${scenic}（見本郵便局）・${jp}（見本郵便局）・${roman}（見本郵便局）・小型印・手押し・押印機・その他`);
  assert.equal(printedText({stampNames:[roman]}),plainChoices);
  const ops=layout({stampNames,postOffice:'浜'.repeat(256),smallName:'山'.repeat(256),otherName:'森'.repeat(256),stampSizeCm:4.5});
  assert.ok(ops.filter(o=>o.type==='slice').every(o=>o.h>0 && o.y+o.h<842));
});

test('first-day postmarks require a separate stamp issue only on export and restore it for editing',async()=>{
  const issueName='春のグリーティング', stampName='切手展';
  for(const method of ['手押し','押印機']) {
    const draft={stampNames:[method],stampName,issueName:'　 '};
    assert.equal(printedText(draft),plainChoices);
    await assert.rejects(renderPdf(draft),e=>e.notice?.key==='issueRequired');
    const form={...draft,issueName,postOffice:'東京中央'};
    assert.equal(printedText(form),plainChoices+'切手名：'+issueName+'取扱局：東京中央郵便局');
    assert.equal(pdfFilename(normalize(form)),'押印指示書-東京中央郵便局-'+issueName+'.pdf');
    assert.deepEqual((await readFormPdf(await renderPdf(form))).form,normalize(form));
  }
  assert.equal(printedText({stampNames:['小型印','手押し','押印機'],stampName,issueName}),
    plainChoices.replace('小型印','小型印（切手展）')+'切手名：'+issueName);
  assert.equal(printedText({stampNames:['小型印'],issueName}),plainChoices);
});

test('pictorial and other postmarks export with optional names and retain selections for editing',async()=>{
  const f={postOffice:'見本',stampNames:['小型印']};
  assert.equal(printedText({...f,stampName:'花まつり'}),plainChoices.replace('小型印','小型印（花まつり）')+'取扱局：見本郵便局');
  for(const input of [f,{stampNames:['その他'],stampName:'　'},{stampNames:['小型印','その他'],smallName:'以前の小型印'},
    {stampNames:['風景印','普通日付印（和文）','普通日付印（欧文）','小型印','その他']}]) {
    const bytes=await renderPdf(input), doc=await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(),1);
    assert.deepEqual(doc.getPage(0).getSize(),{width:595.32,height:841.92});
    assert.deepEqual((await readFormPdf(bytes)).form,normalize(input));
  }
});
