import manifest from './noto-jp-v57.json';
import {asset} from './platform.mjs';
import {issue} from '../public/i18n.mjs';

// [inclusive end codepoint, advance in font units] pairs, generated offline
// from the exact weight-400 metrics. -1 denotes an unsupported character.
const metrics=FORM_METRICS;
export function advance(c) {
  const cp=c.codePointAt(0); let lo=0,hi=metrics.length/2;
  while(lo<hi) {const mid=(lo+hi)>>>1; if(metrics[mid*2]<cp) lo=mid+1; else hi=mid;}
  const w=metrics[lo*2+1];
  if(w===undefined || w<0) throw issue('glyph',c);
  return w/1000;
}

// Google's published, version-pinned unicode ranges. For overlaps, the last
// @font-face takes priority, just as it would in a Google Fonts stylesheet.
const shards=new Map(), bytes=new Map(), registered=new Set(), decoded=new Map();
for(const [id,[,ranges]] of manifest.entries()) for(const range of ranges.split(',')) {
  const [a,b=a]=range.split('-').map(s=>parseInt(s,16));
  for(let cp=a;cp<=b;cp++) shards.set(cp,id);
}
function getBytes(id) {
  if(!bytes.has(id)) bytes.set(id,(async()=>{
    const r=await fetch(manifest[id][0],{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
    if(!r.ok) throw Error(`Google Fonts HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  })());
  return bytes.get(id);
}
function used(ops) {
  return new Set(ops.filter(o=>o.type==='text').flatMap(o=>Array.from(o.text,c=>c.codePointAt(0))));
}
export function preparePreview(ops) {
  for(const cp of used(ops)) {
    const id=shards.get(cp); if(id===undefined || registered.has(id)) continue;
    registered.add(id);
    getBytes(id).then(async b=>{
      const unicodeRange=manifest[id][1].split(',').map(r=>'U+'+r).join(',');
      const font=new FontFace('FormJP',b,{weight:'400',unicodeRange});
      document.fonts.add(await font.load());
    }).catch(()=>{}); // First paint and offline preview use the system fallback.
  }
}

let backup;
export async function pdfTextWriter(doc,ops) {
  const {default:fontkit}=await import('@pdf-lib/fontkit');
  doc.registerFontkit(fontkit);
  const points=used(ops), ids=new Set([...points].map(cp=>shards.get(cp)));
  const perDocument=new Map(), keyFor=new Map();
  async function embed(b,label) {
    return doc.embedFont(b,{subset:true,customName:`NotoSansJP-${label}`,features:{liga:false,kern:false}});
  }
  await Promise.all([...ids].filter(id=>id!==undefined).map(async id=>{
    // FontKit cannot subset transformed WOFF2 glyf data directly. Decode to
    // word-aligned TrueType first, reusing the exact bytes used by FontFace.
    if(!decoded.has(id)) decoded.set(id,Promise.all([getBytes(id),import('woff-lib/woff2/decode')])
      .then(([b,{woff2Decode}])=>woff2Decode(b)).catch(()=>null));
    const ttf=await decoded.get(id); if(!ttf) return;
    const font=await embed(ttf,id), chars=new Set(font.getCharacterSet());
    perDocument.set(id,font);
    for(const cp of points) if(shards.get(cp)===id && chars.has(cp)) keyFor.set(cp,id);
  }));
  if(keyFor.size!==points.size) {
    // Only on PDF export when a shard/decoder is unavailable. Never on page load.
    backup??=asset('form-jp.ttf').catch(e=>{backup=undefined;throw e;});
    perDocument.set(-1,await embed(await backup,'fallback'));
  }
  return (page,o,y,color)=>{
    let x=o.x,run='',previous,runWidth=0;
    const flush=()=>{if(run) page.drawText(run,{font:perDocument.get(previous),size:o.size,x,y,color});x+=runWidth;run='';runWidth=0;};
    for(const c of o.text) {
      const id=keyFor.get(c.codePointAt(0))??-1;
      if(id!==previous) flush();
      previous=id;run+=c;runWidth+=advance(c)*o.size;
    }
    flush();
  };
}
