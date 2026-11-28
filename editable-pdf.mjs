import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {inflateSync} from 'node:zlib';
import {PDFDocument,PDFDict,PDFName,PDFArray,PDFRawStream,PDFString,PDFHexString,AFRelationship} from 'pdf-lib';
import {normalize,bodyLimit,pdfLimit,webImage} from './public/model.mjs';
import {issue} from './public/i18n.mjs';

const name='oshiin-form.json', format='oshiin-shijisho', schemaVersion=1;
const git=promisify(execFile), root=dirname(fileURLToPath(import.meta.url));
const gitHash=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
async function currentCommit() {
  try {
    const {stdout}=await git('git',['rev-parse','--verify','HEAD'],{cwd:root,windowsHide:true,timeout:2500,
      env:{...process.env,GIT_CEILING_DIRECTORIES:dirname(root)}});
    const hash=stdout.trim(); return gitHash.test(hash)?hash:null;
  } catch {return null;} // Standalone copies without Git can still save and reopen documents.
}

// Inputs used only by the editor. Restoring a source URL must never fetch it:
// the actual image bytes are already in the document.
function editorState(state={},form) {
  if(!state || typeof state!=='object' || Array.isArray(state)) throw issue('pdfInvalid');
  const result={};
  for(const k of ['scenicUrl','imageUrl']) {
    const v=state[k]??'';
    if(typeof v!=='string'||v.length>8192) throw issue('pdfInvalid');
    result[k]=v;
  }
  if(state.hiddenStamp && !form.stampSizeCm) {
    const {stampImage}=normalize({stampImage:state.hiddenStamp.stampImage});
    const stampSizeCm=state.hiddenStamp.stampSizeCm??3;
    if(!['number','string'].includes(typeof stampSizeCm) || String(stampSizeCm).length>32) throw issue('pdfInvalid');
    result.hiddenStamp={stampImage,stampSizeCm};
  }
  return result;
}

export function sourceFields(input) {
  return {scenicUrl:input.scenicUrl||'',imageUrl:webImage(input.stampImage)?input.stampImage:''};
}

export async function attachForm(doc,form,state) {
  const snapshot={format,schemaVersion,gitCommit:await currentCommit(),form,editor:editorState(state,form)};
  const bytes=Buffer.from(JSON.stringify(snapshot),'utf8');
  if(bytes.length>bodyLimit) throw issue('large');
  await doc.attach(bytes,name,{mimeType:'application/json',description:'Editable postmark instruction form (UTF-8 JSON)',afRelationship:AFRelationship.Data});
}

// Read only our named attachment from the standard EmbeddedFiles name tree.
function attachment(doc) {
  const key=PDFName.of, names=doc.catalog.lookupMaybe(key('Names'),PDFDict);
  const root=names?.lookupMaybe(key('EmbeddedFiles'),PDFDict);
  const pending=root?[root]:[], visited=new Set();
  while(pending.length) {
    const node=pending.pop(); if(visited.has(node)) continue;
    if(visited.size>=256) throw issue('pdfInvalid'); visited.add(node);
    const entries=node.lookupMaybe(key('Names'),PDFArray);
    for(let i=0;entries && i+1<entries.size();i+=2) {
      if(entries.lookup(i,PDFString,PDFHexString).decodeText()!==name) continue;
      const file=entries.lookup(i+1,PDFDict).lookup(key('EF'),PDFDict).lookup(key('F'),PDFRawStream);
      const filter=file.dict.lookup(key('Filter')), raw=file.getContents();
      if(!filter && raw.length<=bodyLimit) return raw;
      if(filter===key('FlateDecode')) return inflateSync(raw,{maxOutputLength:bodyLimit});
      throw issue('pdfInvalid');
    }
    const kids=node.lookupMaybe(key('Kids'),PDFArray);
    if(kids && kids.size()>256) throw issue('pdfInvalid');
    for(let i=0;kids && i<kids.size();i++) pending.push(kids.lookup(i,PDFDict));
  }
  throw issue('pdfMissing');
}

export async function readFormPdf(bytes) {
  if(bytes.length>pdfLimit) throw issue('pdfSize');
  try {
    const doc=await PDFDocument.load(bytes,{updateMetadata:false});
    const s=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(attachment(doc)));
    if(s?.format!==format) throw issue('pdfInvalid');
    if(s.schemaVersion!==schemaVersion) throw issue('pdfSchema');
    if(s.gitCommit!==null && !(typeof s.gitCommit==='string' && gitHash.test(s.gitCommit))) throw issue('pdfInvalid');
    if(!s.form || typeof s.form!=='object') throw issue('pdfInvalid');
    const form=normalize(s.form);
    return {format,schemaVersion,gitCommit:s.gitCommit,form,editor:editorState(s.editor,form)};
  } catch(e) {throw e.notice?e:issue('pdfInvalid');}
}
