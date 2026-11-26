import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { PDFDocument } from 'pdf-lib';
import { createServer } from '../server.mjs';
import { layout } from '../render.mjs';

test('blank download is the actual source; prefill and JSON produce identical one-page output', async t => {
  const app = createServer(); app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const endpoint = `http://127.0.0.1:${app.address().port}/api/pdf`;
  const asset = p => readFile(new URL(p, import.meta.url));
  const original = await asset('../assets/original.pdf');
  assert.deepEqual(Buffer.from(await (await fetch(endpoint)).arrayBuffer()), original);
  const sample = JSON.parse(await asset('../example.json'));
  sample.stampNames = ['小型印','その他']; sample.otherName='臨時印';
  sample.diagram='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  sample.stampImage=sample.diagram; sample.stampSizeCm=4.5;
  const query = new URLSearchParams();
  for (const [k,v] of Object.entries(sample)) for (const item of [].concat(v)) query.append(k,item);
  const json = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sample)});
  assert.equal(json.status,200); assert.equal(json.headers.get('content-type'),'application/pdf');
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
    const ops=layout({smallName:n,otherName:n,stampNames:['小型印','その他'],impression:'記念押印',instructions:'備考',stampSizeCm:4.5});
    const runs=ops.filter(o=>o.type==='text' && o.text!=='備考');
    assert.equal(runs.map(o=>o.text).join(''),`風景印・小型印（${n}）普通日付印（和文）・その他（${n}）`);
    assert.ok(runs.every(o=>o.size===10.5 && o.x>=211 && o.x+o.w<=532.001));
    const rings=ops.filter(o=>o.type==='ellipse'); assert.equal(rings.length,3);
    assert.ok(runs.at(-1).y < rings.at(-1).cy && ops.filter(o=>o.type==='slice').every(o=>o.h>0 && o.y+o.h<842));
  }
});

test('fixed writing area rejects overflowing instructions instead of truncating them',()=>{
  assert.throws(()=>layout({instructions:'切手\n'.repeat(80)}),e=>e.notice?.key==='overflow');
  assert.deepEqual(layout({name:null,stampNames:[],instructions:''}),[]);
});
