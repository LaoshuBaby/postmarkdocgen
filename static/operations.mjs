export {resolveForm} from '../imports.mjs';
export {importScenic} from '../scenic.mjs';
export async function layout(f) {return (await import('../render.mjs')).layout(f);}
export async function savePdf(f,editor) {
  const bytes=await (await import('../render.mjs')).renderPdf(f,editor);
  return new Blob([bytes],{type:'application/pdf'});
}
export async function openPdf(file) {
  return (await import('../editable-pdf.mjs')).readFormPdf(new Uint8Array(await file.arrayBuffer()));
}
