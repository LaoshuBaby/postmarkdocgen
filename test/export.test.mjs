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

test('fixed printable area rejects overflowing content instead of truncating it',()=>{
  assert.throws(()=>layout({smallName:'印'.repeat(40)}),e=>e.notice?.key==='width');
  assert.throws(()=>layout({instructions:'切手\n'.repeat(80)}),e=>e.notice?.key==='overflow');
  assert.deepEqual(layout({name:null,stampNames:[],instructions:''}),[]);
});
