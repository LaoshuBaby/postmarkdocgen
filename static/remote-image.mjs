import {boundedBytes,dataUrl} from '../bytes.mjs';
import {diagramLimit} from '../public/model.mjs';
import {issue} from '../public/i18n.mjs';
export async function remoteStamp(value) {
  try {
    const u=new URL(value);
    if(u.protocol!=='https:' || u.username || u.password || u.port || !u.hostname.includes('.') || /(?:^\d+\.|\.local(?:host)?$)/i.test(u.hostname)) throw issue('browserImage');
    const r=await fetch(u,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
    if(!r.ok || !r.body) throw issue('browserImage');
    if(Number(r.headers.get('content-length'))>diagramLimit) {await r.body.cancel(); throw issue('imageSize');}
    const b=await boundedBytes(r.body,diagramLimit);
    const v=new DataView(b.buffer);
    if(b.length>=33 && v.getBigUint64(0)===0x89504e470d0a1a0an && v.getUint32(12)===0x49484452) {
      const px=v.getUint32(16)*v.getUint32(20); if(!px || px>16000000) throw issue('pixels');
      return dataUrl(b,'image/png');
    }
    if(b[0]===255 && b[1]===216 && b[2]===255) return dataUrl(b,'image/jpeg');
    throw issue('imageLink');
  } catch(e){throw e.notice?e:issue('browserImage');}
}
