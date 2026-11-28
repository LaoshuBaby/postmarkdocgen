import {issue} from './public/i18n.mjs';
import {diagramLimit} from './public/model.mjs';
import {boundedBytes,dataUrl} from './bytes.mjs';
import {scenicResource} from '#platform';

const origin='https://www.post.japanpost.jp';
const details='/enjoy/culture/stamp/fuke/detail.php';
function detailUrl(value) {
  let u;
  try { u=new URL(value); } catch { throw issue('scenicUrl'); }
  const id=u.searchParams.get('id');
  if(u.origin!==origin || u.username || u.password || ![details,'/kitte_hagaki/stamp/fuke/detail.php'].includes(u.pathname) || !/^\d{1,10}$/.test(id??'')) throw issue('scenicUrl');
  return `${origin}${details}?id=${id}`;
}

function plain(s) {
  const named={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
  return s.replace(/<[^>]*>/g,'').replace(/&(amp|quot|apos|lt|gt|nbsp|#x[\da-f]+|#\d+);/gi,(_,e)=>{
    const n=e[0]==='#' ? (e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):Number(e.slice(1))) : 0;
    return named[e.toLowerCase()] ?? (n>0 && n<=0x10ffff ? String.fromCodePoint(n) : '');
  }).trim();
}

export function parseScenicPage(html,page) {
  // 郵頼送付先 in 備考 can be a *different* post office. Use the labelled
  // value, then the detail heading. Only consider pictures in the stamp block.
  const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??html;
  const office=main.match(/<dt\b[^>]*>\s*郵便局名\s*<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/i)?.[1] ?? main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const block=main.match(/<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstampimg\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const postOffice=plain(office??'');
  if(!postOffice || postOffice.length>256) throw issue('scenicMarkup');
  for(const [tag] of (block??'').matchAll(/<img\b[^>]*>/gi)) {
    const src=tag.match(/\ssrc\s*=\s*(["'])(.*?)\1/i)?.[2];
    if(!src) continue;
    let img; try { img=new URL(plain(src),page); } catch { continue; }
    if(img.origin===origin && !img.username && !img.password && /^\/kitte_hagaki\/stamp\/preview\/img\/fuke\/[\w./-]+\.(?:jpe?g|png|gif|webp)$/i.test(img.pathname)) return {postOffice,imageUrl:img.href};
  }
  throw issue('scenicMarkup');
}

async function download(url,limit,signal) {
  const r=await fetch(scenicResource(url),{redirect:'error',signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok || !r.body || Number(r.headers.get('content-length'))>limit) { await r.body?.cancel(); throw issue('scenicRead'); }
  return boundedBytes(r.body,limit);
}
export async function importScenic(value) {
  const page=detailUrl(value), signal=AbortSignal.timeout(15000);
  try {
    const html=new TextDecoder().decode(await download(page,1024*1024,signal));
    const {postOffice,imageUrl}=parseScenicPage(html,page);
    const b=await download(imageUrl,diagramLimit,signal);
    const ascii=(start,end)=>String.fromCharCode(...b.subarray(start,end));
    const mime=b.length>=8 && new DataView(b.buffer,b.byteOffset).getBigUint64(0)===0x89504e470d0a1a0an?'image/png'
      : b[0]===255 && b[1]===216 && b[2]===255?'image/jpeg'
      : /^GIF8[79]a/.test(ascii(0,6))?'image/gif'
      : ascii(0,4)==='RIFF' && ascii(8,12)==='WEBP'?'image/webp':null;
    if(!mime) throw issue('scenicRead');
    return {postOffice,stampImage:dataUrl(b,mime)};
  } catch(e) { throw e.notice?e:issue('scenicRead'); }
}
