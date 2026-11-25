import {normalize,fromQuery,stamps,kinds,keys,diagramLimit,bodyLimit} from './model.mjs';
const $ = s => document.querySelector(s), fields = $('#form').elements;
let diagram = '', revision = 0, timer, imageRevision = 0;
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
    else if (key==='stampNames') for (const box of fields.stampNames) box.checked=v[key].includes(box.value);
    else fields[key].value=v[key];
  }
}
function values() {
  const data=new FormData($('#form'));
  return normalize({...Object.fromEntries(data),stampNames:data.getAll('stampNames'),diagram});
}
async function post(path,form) {
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});
  if (!r.ok) throw Error(await r.text());
  return r;
}
function paint(ops, img) {
  const ns='http://www.w3.org/2000/svg', frag=document.createDocumentFragment();
  for (const o of ops) {
    const el=document.createElementNS(ns,o.type);
    let attrs;
    if (o.type==='text') { el.textContent=o.text; attrs={x:o.x,y:o.y,'font-size':o.size,textLength:o.w,lengthAdjust:'spacingAndGlyphs'}; }
    if (o.type==='ellipse') attrs={cx:o.cx,cy:o.cy,rx:o.rx,ry:o.ry,fill:'none',stroke:'black','stroke-width':0.85};
    if (o.type==='image') attrs={href:img,x:o.x,y:o.y,width:o.w,height:o.h,preserveAspectRatio:'xMidYMid meet'};
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    frag.append(el);
  }
  $('#overlay').replaceChildren(frag);
}
function refresh() {
  const id=++revision; clearTimeout(timer); status('');
  timer=setTimeout(async()=>{
    try { const f=values(), ops=await (await post('/api/layout',f)).json(); if(id===revision) paint(ops,f.diagram); }
    catch(e) { if(id===revision) { paint([], ''); status(`预览未更新：${e.message}`,true); } }
  },90);
}
$('#form').addEventListener('input',e=>{if (e.target.type!=='file') refresh();});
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
  e.preventDefault(); const btn=$('#pdf'); btn.disabled=true; status('正在生成 PDF…');
  try { const blob=await (await post('/api/pdf',values())).blob(); const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download='押印指示書.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status('PDF 已生成，已开始下载。'); }
  catch(err){status(`未能生成 PDF：${err.message}`,true);} finally{btn.disabled=false;}
};
try { setForm(fromQuery(new URLSearchParams(location.hash.slice(1) || location.search))); refresh(); } catch(e){status(`参数导入失败：${e.message}`,true);}
