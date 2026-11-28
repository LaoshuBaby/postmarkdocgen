import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {renderPdf} from '../render.mjs';
import {readFormPdf} from '../editable-pdf.mjs';
import {normalize} from '../public/model.mjs';

test('editable PDF round-trip preserves all fields, embedded images, source and producing commit',async()=>{
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  const form=normalize({name:'確認用',phone:'0001',stampNames:['風景印','その他'],postOffice:'見本',stampName:'記念展',impression:'引受消印',instructions:'一行目\n二行目',diagram:png,stampImage:png,stampSizeCm:4.5,examplePosition:'bottom-left',showExample:false});
  const editor={imageUrl:'https://example.invalid/stamp.png',scenicUrl:''};
  const first=await readFormPdf(await renderPdf(form,editor));
  let head=null;
  try {head=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();} catch {}
  assert.equal(first.gitCommit,head); assert.deepEqual(first.form,form); assert.deepEqual(first.editor,editor);
  const changed={...first.form,phone:'0002'};
  const second=await readFormPdf(await renderPdf(changed,first.editor));
  assert.deepEqual(second.form,changed); assert.deepEqual(second.editor,editor);
});

test('original PDF without an editable attachment is identified',async()=>{
  const bytes=await readFile(new URL('../assets/original.pdf',import.meta.url));
  await assert.rejects(readFormPdf(bytes),e=>e.notice?.key==='pdfMissing');
});
