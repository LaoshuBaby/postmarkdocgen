import {normalize,fromQuery,stamps,kinds,keys,diagramLimit,bodyLimit} from './model.mjs';
const $ = s => document.querySelector(s), fields = $('#form').elements;
let diagram = '', revision = 0, timer, imageRevision = 0;
let stampImage = '', stampRevision = 0, stampBusy = false;
const enabled = $('#stampEnabled'), size = $('#stampSizeCm');
function stampControls() {
  $('#stampTools').hidden=!enabled.checked; size.disabled=!enabled.checked;
  $('#removeStamp').hidden=!stampImage;
}
for (const value of stamps) {
  const box = document.createElement('input'), label = document.createElement('label');
  Object.assign(box,{type:'checkbox',name:'stampNames',value});
  label.append(box,value); $('#stampNames').append(label);
}
for (const k of kinds) $('#impression').add(new Option(k,k));
function status(s,error=false) { $('#status').textContent=s; $('#status').classList.toggle('error',error); }
function setForm(data) {
  const v=normalize(data);
  for (const key of keys) {
    if (key==='diagram') { diagram=v.diagram; ++imageRevision; $('#diagramFile').value=''; $('#removeImage').hidden=!diagram; }
    else if (key==='stampImage') { ++stampRevision; stampBusy=false; stampImage=v.stampImage; $('#stampFile').value=''; $('#stampMessage').textContent=''; }
    else if (key==='stampSizeCm') { enabled.checked=!!v.stampSizeCm; size.value=v.stampSizeCm || 3; stampControls(); }
    else if (key==='stampNames') for (const box of fields.stampNames) box.checked=v[key].includes(box.value);
    else fields[key].value=v[key];
  }
}
function values() {
  const data=new FormData($('#form'));
  if (enabled.checked && !size.validity.valid) throw Error('戳样框边长必须在 2 至 4.5 cm 之间。');
  return normalize({...Object.fromEntries(data),stampNames:data.getAll('stampNames'),diagram,
    stampImage:enabled.checked ? stampImage : '',stampSizeCm:enabled.checked ? size.value : ''});
}
async function post(path,form) {
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});
  if (!r.ok) throw Error(await r.text());
  return r;
}
function paint(ops, form) {
  const ns='http://www.w3.org/2000/svg', frag=document.createDocumentFragment();
  $('#template').setAttribute('y',0);
  for (const o of ops) {
    if (o.type==='templateOffset') { $('#template').setAttribute('y',o.dy); continue; }
    const el=document.createElementNS(ns,o.type);
    let attrs;
    if (o.type==='text') { el.textContent=o.text; attrs={x:o.x,y:o.y,'font-size':o.size,textLength:o.w,lengthAdjust:'spacingAndGlyphs'}; }
    if (o.type==='ellipse') attrs={cx:o.cx,cy:o.cy,rx:o.rx,ry:o.ry,fill:'none',stroke:'black','stroke-width':0.85};
    if (o.type==='rect') attrs={x:o.x,y:o.y,width:o.w,height:o.h,fill:'none',stroke:'black','stroke-width':o.stroke};
    if (o.type==='image') attrs={href:form[o.source],x:o.x,y:o.y,width:o.w,height:o.h,preserveAspectRatio:'xMidYMid meet'};
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    frag.append(el);
  }
  $('#overlay').replaceChildren(frag);
}
function refresh() {
  const id=++revision; clearTimeout(timer); status('');
  timer=setTimeout(async()=>{
    try { const f=values(), ops=await (await post('/api/layout',f)).json(); if(id===revision) paint(ops,f); }
    catch(e) { if(id===revision) { paint([], ''); status(`预览未更新：${e.message}`,true); } }
  },90);
}
$('#form').addEventListener('input',e=>{if (e.target.type!=='file') refresh();});
enabled.oninput=()=>{ ++stampRevision; stampBusy=false; stampControls(); $('#stampMessage').textContent=''; };
$('#removeStamp').onclick=()=>{ ++stampRevision; stampBusy=false; stampImage=''; $('#stampFile').value=''; $('#stampMessage').textContent=''; stampControls(); refresh(); };
const stampTypes=['image/png','image/jpeg','image/webp'];
async function loadStamp(getBlob) {
  const job=++stampRevision, msg=$('#stampMessage'); stampBusy=true; msg.textContent='正在读取戳样…';
  try {
    const file=await getBlob();
    if (!file || !stampTypes.includes(file.type)) throw Error('请选择或复制 PNG、JPEG 或 WebP 图片。');
    const src=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>fail(Error('图片读取失败。'));r.readAsDataURL(file);});
    const img=new Image(); img.src=src; await img.decode();
    if (job!==stampRevision) return;
    // 840 px gives >470 dpi at 4.5 cm; RGBA PNG still fits the 3 MiB limit.
    const ratio=Math.min(1,840/Math.max(img.naturalWidth,img.naturalHeight)), c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*ratio)); c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=c.getContext('2d'); ctx.imageSmoothingQuality='high'; ctx.drawImage(img,0,0,c.width,c.height);
    stampImage=c.toDataURL('image/png'); enabled.checked=true; stampControls(); refresh(); msg.textContent='戳样已添加。';
  } catch(e) { if(job===stampRevision) msg.textContent=e.message; }
  finally { if(job===stampRevision) stampBusy=false; }
}
$('#stampFile').onchange=e=>{const f=e.target.files[0]; if(f) loadStamp(()=>f); e.target.value='';};
document.addEventListener('paste',e=>{
  const d=e.clipboardData; if(!d) return;
  const f=Array.from(d.files).find(f=>stampTypes.includes(f.type)) ||
    Array.from(d.items).find(i=>i.kind==='file' && stampTypes.includes(i.type))?.getAsFile();
  if (f) { e.preventDefault(); loadStamp(()=>f); }
});
$('#pasteStamp').onclick=()=>loadStamp(async()=>{
  let items;
  try { items=await navigator.clipboard.read(); }
  catch { throw Error('请在此页面按 Ctrl+V（Mac：⌘V）粘贴图片。'); }
  for (const item of items) { const t=stampTypes.find(t=>item.types.includes(t)); if(t) return item.getType(t); }
  throw Error('剪贴板里没有图片。请先复制戳样或截图。');
});
$('#removeImage').onclick=()=>{++imageRevision; diagram=''; $('#diagramFile').value=''; $('#removeImage').hidden=true; refresh();};
$('#diagramFile').onchange=async e=>{
  const file=e.target.files[0], id=++imageRevision; if(!file) return;
  try {
    if(file.size>diagramLimit) throw Error('位置图不能超过 3 MiB。');
    if(!['image/png','image/jpeg'].includes(file.type)) throw Error('请选择 PNG 或 JPEG。');
    const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(Error('无法读取图片。'));r.readAsDataURL(file);});
    const img=new Image(); img.src=url; await img.decode();
    if(id!==imageRevision) return;
    diagram=url; $('#removeImage').hidden=false; refresh();
  } catch(err){if(id===imageRevision) { e.target.value=''; status(err.message,true); }}
};
$('#import').onclick=()=>$('#jsonFile').click();
$('#jsonFile').onchange=async e=>{
  try { const file=e.target.files[0]; if(!file) return; if(file.size>bodyLimit) throw Error('JSON 文件过大。'); setForm(JSON.parse((await file.text()).replace(/^\uFEFF/,''))); refresh(); }
  catch(err){status(`导入失败：${err.message}`,true);} finally{e.target.value='';}
};
$('#form').onsubmit=async e=>{
  e.preventDefault(); if(stampBusy) { status('请等戳样读取完毕后再保存。'); return; } const btn=$('#pdf'); btn.disabled=true; status('正在生成 PDF…');
  try { const blob=await (await post('/api/pdf',values())).blob(); const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download='押印指示書.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status('PDF 已生成，已开始下载。'); }
  catch(err){status(`未能生成 PDF：${err.message}`,true);} finally{btn.disabled=false;}
};
try { setForm(fromQuery(new URLSearchParams(location.hash.slice(1) || location.search))); refresh(); } catch(e){status(`参数导入失败：${e.message}`,true);}
