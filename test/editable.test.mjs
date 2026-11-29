import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {PDFDocument} from 'pdf-lib';
import {renderPdf} from '../render.mjs';
import {readFormPdf,sourceFields} from '../editable-pdf.mjs';
import {normalize} from '../public/model.mjs';
import {createServer} from '../server.mjs';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const urlA='https://www.post.japanpost.jp/enjoy/culture/stamp/fuke/detail.php?id=10001';
const urlB='https://example.invalid/stamp-b.png';
const subject=async bytes=>(await PDFDocument.load(bytes)).getSubject();

test('editable PDF round-trip preserves all fields, embedded images, source and producing commit',async()=>{
  const form=normalize({name:'確認用',phone:'0001',stampNames:['風景印','その他'],postOffice:'見本',stampName:'記念展',impression:'引受消印',instructions:'一行目\n二行目',diagram:png,stampImage:png,stampSizeCm:4.5,examplePosition:'bottom-left',showExample:false});
  const editor={imageUrl:urlB,scenicUrl:'',stampSourceUrl:urlB};
  const firstBytes=await renderPdf(form,editor), first=await readFormPdf(firstBytes);
  assert.equal(await subject(firstBytes),`Imported from: ${urlB}`);
  let head=null;
  try {head=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();} catch {}
  assert.equal(first.gitCommit,head); assert.deepEqual(first.form,form); assert.deepEqual(first.editor,editor);
  const changed={...first.form,phone:'0002'};
  const second=await readFormPdf(await renderPdf(changed,first.editor));
  assert.deepEqual(second.form,changed); assert.deepEqual(second.editor,editor);
});

test('each PDF uses the confirmed image source rather than draft URLs or the previous document',async()=>{
  const form={stampImage:png,showExample:false}, drafts={scenicUrl:urlA,imageUrl:urlB};
  for(const source of [urlA,urlB,'',urlA]) {
    const bytes=await renderPdf(form,{...drafts,stampSourceUrl:source});
    assert.equal(await subject(bytes),source?`Imported from: ${source}`:'');
    assert.equal((await readFormPdf(bytes)).editor.stampSourceUrl,source);
  }
  const removed=await renderPdf({}, {...drafts,stampSourceUrl:urlA});
  assert.equal(await subject(removed),'');
  assert.equal((await readFormPdf(removed)).editor.stampSourceUrl,'');
  assert.equal(sourceFields({scenicUrl:urlA}).stampSourceUrl,urlA);
  assert.equal(sourceFields({scenicUrl:urlA,stampImage:urlB}).stampSourceUrl,urlB);
  assert.equal(sourceFields({scenicUrl:urlA,stampImage:png}).stampSourceUrl,'');
});

test('a hidden image retains its confirmed source when reopened and enabled again',async()=>{
  const editor={scenicUrl:urlA,stampSourceUrl:urlA,hiddenStamp:{stampImage:png,stampSizeCm:3}};
  const hidden=await renderPdf({},editor), restored=await readFormPdf(hidden);
  assert.equal(await subject(hidden),`Imported from: ${urlA}`);
  assert.equal(restored.editor.stampSourceUrl,urlA);
  const visible=await renderPdf({...restored.form,...restored.editor.hiddenStamp},restored.editor);
  assert.equal(await subject(visible),`Imported from: ${urlA}`);
  assert.equal((await readFormPdf(visible)).editor.hiddenStamp,undefined);
});

test('older attachments do not infer image provenance from potentially stale URL input fields',async()=>{
  const doc=await PDFDocument.create(); doc.addPage();
  const old={format:'oshiin-shijisho',schemaVersion:1,gitCommit:null,form:normalize({stampImage:png}),editor:{scenicUrl:urlA,imageUrl:urlB}};
  await doc.attach(new TextEncoder().encode(JSON.stringify(old)),'oshiin-form.json');
  const restored=await readFormPdf(await doc.save());
  assert.equal(restored.editor.stampSourceUrl,'');
  assert.equal(await subject(await renderPdf(restored.form,restored.editor)),'');
});

test('CLI edits keep the existing source, but replacing the image clears it even with old URL drafts',async t=>{
  const parent=join(tmpdir(),'opencode'); await mkdir(parent,{recursive:true});
  const dir=await mkdtemp(join(parent,'postmarkdocgen-source-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const original=join(dir,'original.pdf'), edited=join(dir,'edited.pdf'), replaced=join(dir,'replaced.pdf');
  await writeFile(original,await renderPdf({stampImage:png},{scenicUrl:urlA,imageUrl:urlB,stampSourceUrl:urlA}));
  const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
  execFileSync(process.execPath,[cli,'--input',original,'--phone','0002','--output',edited],{stdio:'pipe'});
  const edit=await readFile(edited); assert.equal(await subject(edit),`Imported from: ${urlA}`);
  assert.equal((await readFormPdf(edit)).editor.stampSourceUrl,urlA);
  execFileSync(process.execPath,[cli,'--input',edited,'--stampImage',png,'--output',replaced],{stdio:'pipe'});
  const replacement=await readFile(replaced); assert.equal(await subject(replacement),'');
  assert.equal((await readFormPdf(replacement)).editor.stampSourceUrl,'');
});

test('HTTP URL imports record the URL resolved for that request, overriding stale editor provenance',async t=>{
  const other=urlA.replace('10001','10002'), image='https://www.post.japanpost.jp/kitte_hagaki/stamp/preview/img/fuke/test.png';
  const realFetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url===urlA || url===other) return new Response('<main><h1>見本郵便局</h1><div class="stampimg"><img src="'+image+'"></div></main>');
    if(url===image) return new Response(Buffer.from(png.split(',')[1],'base64'));
    return realFetch(url,options);
  });
  const app=createServer(); app.listen(0,'127.0.0.1'); await once(app,'listening');
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const endpoint=`http://127.0.0.1:${app.address().port}/api/pdf`;
  for(const url of [urlA,other]) {
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenicUrl:url,editor:{scenicUrl:urlB,stampSourceUrl:urlB}})});
    assert.equal(res.status,200);
    const bytes=new Uint8Array(await res.arrayBuffer());
    assert.equal(await subject(bytes),`Imported from: ${url}`);
    assert.equal((await readFormPdf(bytes)).editor.stampSourceUrl,url);
  }
});

test('original PDF without an editable attachment is identified',async()=>{
  const bytes=await readFile(new URL('../assets/original.pdf',import.meta.url));
  await assert.rejects(readFormPdf(bytes),e=>e.notice?.key==='pdfMissing');
});
