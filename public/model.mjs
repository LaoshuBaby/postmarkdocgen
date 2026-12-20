import {issue} from './i18n.mjs';
// Change this amount when the minimum postage for a commemorative postmark changes.
export const MIN_POSTAGE_YEN = 85;

// The picker, print preview and PDF share a 32 × 36 pt stamp with perforated edges.
const denomination=String(MIN_POSTAGE_YEN), textWidth=Math.min(26,denomination.length*11);
export const exampleStamp = {
  text:denomination, textWidth, textX:(32-textWidth)/2, baseline:27.5, size:25,
  color:[128,193,65],
  path:'M0 0'+'h1c0 1.3 2 1.3 2 0h1'.repeat(8)+'v1c-1.3 0 -1.3 2 0 2v1'.repeat(9)
    +'h-1c0 -1.3 -2 -1.3 -2 0h-1'.repeat(8)+'v-1c1.3 0 1.3 -2 0 -2v-1'.repeat(9)+'Z'
};
export const officeStamps = ['風景印','普通日付印（和文）','普通日付印（欧文）'];
const firstDayStamps = ['手押し','押印機'];
export const stamps = [...officeStamps,'小型印',...firstDayStamps,'その他'];
export const requestsFirstDay = names => names.some(name=>firstDayStamps.includes(name));
export const kinds = ['記念押印', '引受消印'];
// Offsets from the stamp, in panel order. Older forms use "corner" for bottom right.
export const examplePositions = {
  'top-left':[-1,-1], above:[0,-1], 'top-right':[1,-1],
  left:[-1,0],                      right:[1,0],
  'bottom-left':[-1,1], below:[0,1], corner:[1,1]
};
export const keys = ['name', 'phone', 'stampNames', 'postOffice', 'stampName', 'issueName', 'impression', 'instructions', 'diagram', 'stampImage', 'stampSizeCm','showExample','examplePosition','showCredit'];
export const inputKeys = [...keys,'smallName','otherName']; // legacy JSON, URL and CLI inputs
export const sourceKeys = [...inputKeys,'scenicUrl'];
export const webImage=v=>typeof v==='string' && /^https?:\/\//i.test(v);
export function importedStampUrl(input) {
  if(input?.stampImage) return webImage(input.stampImage)?input.stampImage.trim():'';
  return webImage(input?.scenicUrl)?input.scenicUrl.trim():'';
}
export function inlineStamp(v) {
  if(typeof v==='string' && /^(?:iVBORw0KGgo|\/9j\/)[A-Za-z0-9+/]*={0,2}$/.test(v)) return `data:image/${v[0]==='/'?'jpeg':'png'};base64,${v}`;
  return v;
}
export function officeName(value) {
  const s=value.trim(); return !s || s.includes('郵便局') ? s : `${s}郵便局`;
}
export function displayStampName(f) {
  if (f.stampName) return f.stampName;
  const names=f.stampNames.filter(s=>s==='小型印' || s==='その他').map(s=>s==='小型印'?f.smallName:f.otherName);
  return [...new Set((names.some(Boolean)?names:[f.smallName,f.otherName]).filter(Boolean))].join('／');
}
export function pdfFilename(f) {
  const clean=s=>s.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'_').trim().replace(/[. ]+$/u,'');
  const title=requestsFirstDay(f.stampNames) && f.issueName ? f.issueName : displayStampName(f);
  const parts=[officeName(f.postOffice),title].map(clean).filter(Boolean);
  const build=()=>['押印指示書',...parts].join('-')+'.pdf';
  const full=build(), encoder=new TextEncoder(), bytes=s=>encoder.encode(s).length;
  if(bytes(full)<=240) return full;
  // Retain some of each identifier, even when both names are long. The suffix
  // distinguishes names which differ only beyond the filesystem limit.
  let hash=2166136261; for(const b of encoder.encode(full)) hash=Math.imul(hash^b,16777619);
  while(bytes(build())>230) {
    const i=parts.length===2 && bytes(parts[1])>bytes(parts[0])?1:0;
    parts[i]=Array.from(parts[i]).slice(0,-1).join('');
  }
  return build().slice(0,-4)+'-'+(hash>>>0).toString(16).padStart(8,'0')+'.pdf';
}
export const diagramLimit = 3 * 1024 * 1024;
export const bodyLimit = 8 * 1024 * 1024 + 64 * 1024;
export const pdfLimit = 96 * 1024 * 1024;

export function normalize(source = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw issue('object');
  for (const key of Object.keys(source)) if (!inputKeys.includes(key)) throw issue('unknown',key);
  const form = {};
  for (const key of inputKeys) {
    let v = source[key] ?? '';
    if(key==='showExample' || key==='showCredit') {
      if (![true,false,'','true','false'].includes(v)) throw issue('enum',key,'true / false');
      form[key]=v==='' ? key==='showExample' : v===true || v==='true'; continue;
    }
    if(key==='examplePosition') {
      if(v==='') v='corner';
      if(typeof v!=='string' || !Object.hasOwn(examplePositions,v)) throw issue('enum',key,Object.keys(examplePositions).join(' / '));
      form[key]=v; continue;
    }
    if (key === 'stampNames') {
      v = Array.isArray(v) ? v : [v];
      if (v.some(x => x !== '' && !stamps.includes(x))) throw issue('enum',key,stamps.join(' / '));
      form[key] = stamps.filter(x => v.includes(x));
      continue;
    }
    if (key === 'stampSizeCm') {
      if (v === '') { form[key] = form.stampImage ? 3 : ''; continue; }
      if (!['number','string'].includes(typeof v) || !Number.isFinite(Number(v)) || Number(v)<2 || Number(v)>4.5) throw issue('sizeRange');
      form[key] = Number(v); continue;
    }
    if (typeof v !== 'string') throw issue('string',key);
    if (key === 'diagram' || key === 'stampImage') {
      if(key==='stampImage') v=inlineStamp(v);
      if (v.length > Math.ceil(diagramLimit / 3) * 4 + 32) throw issue('imageSize');
      if (v && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)) throw issue('dataUrl',key);
    } else {
      v = v.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').normalize('NFC');
      if (key === 'stampName' || key === 'issueName' || key === 'smallName' || key === 'otherName') v=v.replace(/\n/g,' ').trim();
      if (key !== 'instructions' && v.includes('\n')) throw issue('oneLine',key);
      if (/[\u0000-\u0009\u000b-\u001f\u007f]/.test(v)) throw issue('control',key);
      if (v.length > (key === 'instructions' ? 5000 : 256)) throw issue('length',key);
    }
    if (key === 'impression' && v && !kinds.includes(v)) throw issue('enum',key,kinds.join(' / '));
    form[key] = v;
  }
  return form;
}

export function fromQuery(params) {
  const obj = params.has('data') ? JSON.parse(params.get('data')) : {};
  if(!obj || typeof obj!=='object' || Array.isArray(obj)) throw issue('object');
  for (const key of new Set(params.keys())) {
    if (key === 'data') continue;
    if (!sourceKeys.includes(key)) throw issue('unknown',key);
    obj[key] = key === 'stampNames' ? params.getAll(key) : params.get(key);
  }
  return obj; // Resolve import-only parameters before applying form defaults.
}
