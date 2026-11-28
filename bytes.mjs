import {issue} from './public/i18n.mjs';
export async function boundedBytes(stream,limit) {
  const chunks=[], reader=stream.getReader(); let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read(); if(done) break;
      if((size+=value.length)>limit) {await reader.cancel(); throw issue('large');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  const out=new Uint8Array(size); let offset=0;
  for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;}
  return out;
}
export function dataUrl(bytes,mime) {
  let raw=''; for(let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return `data:${mime};base64,${btoa(raw)}`;
}
