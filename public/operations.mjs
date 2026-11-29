import {issue} from './i18n.mjs';
document.fonts.add(new FontFace('FormJP','url(/form-jp.ttf)',{display:'swap'}));
async function post(path,form) {
  const binary=form instanceof Blob;
  let r; try {
    r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':binary?'application/pdf':'application/json','Accept':'application/json, application/pdf','Accept-Language':document.documentElement.lang},body:binary?form:JSON.stringify(form)});
  } catch {throw issue('offline');}
  if(!r.ok) {
    const payload=await r.json().catch(()=>null);
    throw payload?.error?.key ? issue(payload.error.key,...(payload.error.args||[])) : issue('unexpected');
  }
  return r;
}
export const layout=f=>post('layout',f).then(r=>r.json());
export const resolveForm=f=>post('resolve',f).then(r=>r.json());
export const importScenic=url=>post('import-scenic',{url}).then(r=>r.json());
export const openPdf=file=>post('open-pdf',file).then(r=>r.json());
export const savePdf=(f,editor)=>post('pdf',{...f,editor}).then(r=>r.blob());
export async function currentCommit() {
  const r=await fetch('/api/version');
  return r.ok ? (await r.json()).gitCommit : null;
}
