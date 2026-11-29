export {resolveForm} from '../imports.mjs';
export {importScenic} from '../scenic.mjs';
export {currentCommit} from './platform.mjs';
export async function layout(f) {
  const [{layout},{preparePreview}]=await Promise.all([import('../render.mjs'),import('./form-font.mjs')]);
  const ops=layout(f); preparePreview(ops); return ops;
}
export async function savePdf(f,editor) {
  const bytes=await (await import('../render.mjs')).renderPdf(f,editor);
  return new Blob([bytes],{type:'application/pdf'});
}
export async function openPdf(file) {
  return (await import('../editable-pdf.mjs')).readFormPdf(new Uint8Array(await file.arrayBuffer()));
}
