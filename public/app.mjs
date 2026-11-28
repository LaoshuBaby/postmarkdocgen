import {normalize,fromQuery,stamps,kinds,keys,displayStampName,pdfFilename,diagramLimit,bodyLimit,pdfLimit,webImage} from './model.mjs';
import {locales,msg,text,issue,problem} from './i18n.mjs';
const $ = s => document.querySelector(s), fields = $('#form').elements;
const seal=$('.mast .seal'), logo=new Image(32,32);
logo.alt=''; logo.className='mast-logo'; logo.referrerPolicy='no-referrer';
logo.src=seal.dataset.logo;
logo.decode().then(()=>seal.replaceWith(logo)).catch(()=>{}); // Keep the framed 印 until a usable image is ready.
let diagram = '', revision = 0, timer, imageRevision = 0;
let stampImage = '', stampRevision = 0, stampBusy = false;
let legacyDetails=null;
const enabled = $('#stampEnabled'), size = $('#stampSizeCm');
let lang='ja';
const storageKey='oshiin.language', notices=new Map();
try { const saved=localStorage.getItem(storageKey); if(locales.includes(saved)) lang=saved; } catch {}
function announce(id,notice,error=false) {
  notices.set(id,notice); $(id).textContent=text(lang,notice); $(id).classList.toggle('error',error);
}
const personalKeys=['name','phone'];
function containsPersonalParams(part) {
  const params=new URLSearchParams(part.slice(1));
  if(personalKeys.some(k=>params.getAll(k).some(v=>v.trim()))) return true;
  return params.getAll('data').some(raw=>{
    try { const obj=JSON.parse(raw); return personalKeys.some(k=>String(obj?.[k]??'').trim()); }
    catch { return false; }
  });
}
function checkPrivacyUrl() {
  // Both parts are shared, even if only the fragment was used for prefill.
  const notice=[location.search,location.hash].some(containsPersonalParams)?'privacyInUrl':'';
  if(notices.get('#privacyHint')!==notice) announce('#privacyHint',notice);
  $('#privacyHint').hidden=!notice;
}
checkPrivacyUrl();
for(const event of ['hashchange','popstate','pageshow']) window.addEventListener(event,checkPrivacyUrl);
function applyLanguage() {
  document.documentElement.lang=lang==='zh'?'zh-CN':lang;
  $('#language').setAttribute('aria-label',text(lang,'language'));
  for(const btn of document.querySelectorAll('#language button')) btn.setAttribute('aria-pressed',String(btn.value===lang));
  for(const node of document.querySelectorAll('[data-t]')) node.textContent=text(lang,node.dataset.t);
  $('#instructions').placeholder=text(lang,'placeholder'); $('#paper').setAttribute('aria-label',text(lang,'previewAria'));
  for (const [id,notice] of notices) $(id).textContent=text(lang,notice);
}
for(const btn of document.querySelectorAll('#language button')) btn.onclick=()=>{ lang=btn.value; applyLanguage(); try {localStorage.setItem(storageKey,lang);} catch {} };
function about(open) { $('#aboutPanel').hidden=!open; $('#aboutToggle').setAttribute('aria-expanded',String(open)); }
$('#aboutToggle').onclick=()=>about($('#aboutPanel').hidden);
$('#aboutClose').onclick=()=>{about(false);$('#aboutToggle').focus();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#aboutPanel').hidden) $('#aboutClose').click();});
document.addEventListener('click',e=>{if(!$('#aboutPanel').hidden&&!$('#about').contains(e.target)) about(false);});
function stampControls() {
  $('#stampTools').hidden=!enabled.checked; size.disabled=!enabled.checked;
  $('#removeStamp').hidden=!stampImage;
}
for (const value of stamps) {
  const box = document.createElement('input'), label = document.createElement('label');
  Object.assign(box,{type:'checkbox',name:'stampNames',value});
  const caption=document.createElement('span'); caption.dataset.t=value;
  label.append(box,caption); $('#stampNames').append(label);
}
for (const value of kinds) {
  const box=document.createElement('input'), label=document.createElement('label'), caption=document.createElement('span');
  Object.assign(box,{type:'radio',name:'impression',value}); caption.dataset.t=value;
  label.append(box,caption); $('#impressionGroup').append(label);
}
$('#impressionGroup').oninput=()=>{ $('#clearKind').hidden=false; };
$('#showExample').oninput=()=>{ $('#examplePosition').disabled=!$('#showExample').checked; };
$('#clearKind').onclick=()=>{ for(const b of fields.impression) b.checked=false; $('#clearKind').hidden=true; fields.impression[0].focus(); refresh(); };
applyLanguage();
const status=(notice,error=false)=>announce('#status',notice,error);
const stampNotice=(notice,error=false)=>announce('#stampMessage',notice,error);
function setForm(data) {
  const v=normalize(data);
  // An old form may name two different postmarks. Keep those associations until
  // the user edits the new shared field, rather than printing both names twice.
  legacyDetails=!v.stampName && v.smallName && v.otherName && v.smallName!==v.otherName
    ? {stampName:'',smallName:v.smallName,otherName:v.otherName} : null;
  for (const key of keys) {
    if (key==='diagram') { diagram=v.diagram; ++imageRevision; $('#diagramFile').value=''; $('#removeImage').hidden=!diagram; }
    else if (key==='stampImage') { ++stampRevision; stampBusy=false; stampImage=v.stampImage; $('#stampFile').value=''; stampNotice(''); }
    else if (key==='stampSizeCm') { enabled.checked=!!v.stampSizeCm; size.value=v.stampSizeCm || 3; stampControls(); }
    else if (key==='stampNames') for (const box of fields.stampNames) box.checked=v[key].includes(box.value);
    else if (key==='stampName') fields.stampName.value=displayStampName(v);
    else if (key==='impression') { for(const b of fields.impression) b.checked=b.value===v[key]; $('#clearKind').hidden=!v[key]; }
    else if (key==='showExample') { $('#showExample').checked=v[key]; $('#examplePosition').disabled=!v[key]; }
    else fields[key].value=v[key];
  }
  fitNameInputs();
}
function fitNameInputs() {
  for(const el of document.querySelectorAll('.stamp-name:not(:disabled)')) {
    el.style.height='auto'; el.style.height=(el.scrollHeight+el.offsetHeight-el.clientHeight)+'px';
  }
}
window.addEventListener('resize',fitNameInputs);
function values() {
  const data=new FormData($('#form'));
  if (enabled.checked && !size.validity.valid) throw issue('sizeRange');
  return normalize({...Object.fromEntries(data),...legacyDetails,stampNames:data.getAll('stampNames'),diagram,showExample:$('#showExample').checked,examplePosition:$('#examplePosition').value,
    stampImage:enabled.checked ? stampImage : '',stampSizeCm:enabled.checked ? size.value : ''});
}
async function post(path,form) {
  let r; const binary=form instanceof Blob;
  try { r=await fetch(path,{method:'POST',headers:{'Content-Type':binary?'application/pdf':'application/json','Accept':'application/json, application/pdf','Accept-Language':lang},body:binary?form:JSON.stringify(form)}); }
  catch { throw issue('offline'); }
  if (!r.ok) {
    const payload=await r.json().catch(()=>null);
    throw payload?.error?.key ? issue(payload.error.key,...(payload.error.args||[])) : issue('unexpected');
  }
  return r;
}
function paint(ops, form) {
  const ns='http://www.w3.org/2000/svg', frag=document.createDocumentFragment();
  $('#template').setAttribute('y',0);
  $('#template').setAttribute('visibility',ops.some(o=>o.type==='slice')?'hidden':'visible');
  for (const o of ops) {
    if (o.type==='templateOffset') { $('#template').setAttribute('y',o.dy); continue; }
    if (o.type==='slice') {
      const band=document.createElementNS(ns,'svg'), art=document.createElementNS(ns,'image');
      const attrs={x:o.x,y:o.y,width:o.w,height:o.h,viewBox:`${o.x} ${o.sy} ${o.w} ${o.sh}`,preserveAspectRatio:'none',overflow:'hidden'};
      for(const [k,v] of Object.entries(attrs)) band.setAttribute(k,v);
      art.setAttribute('href','/original.svg'); art.setAttribute('width',595.32); art.setAttribute('height',841.92);
      band.append(art); frag.append(band); continue;
    }
    const el=document.createElementNS(ns,o.type==='exampleCard'?'image':o.type);
    let attrs;
    if (o.type==='text') { el.textContent=o.text; attrs={x:o.x,y:o.y,'font-size':o.size,textLength:o.w,lengthAdjust:'spacingAndGlyphs'}; }
    if (o.type==='ellipse') attrs={cx:o.cx,cy:o.cy,rx:o.rx,ry:o.ry,fill:'none',stroke:'black','stroke-width':0.85};
    if (o.type==='rect') attrs={x:o.x,y:o.y,width:o.w,height:o.h,fill:'none',stroke:'black','stroke-width':o.stroke};
    if (o.type==='image') attrs={href:form[o.source],x:o.x,y:o.y,width:o.w,height:o.h,preserveAspectRatio:'xMidYMid meet'};
    if (o.type==='exampleCard') attrs={href:'/example-card.jpg',x:o.x,y:o.y,width:o.w,height:o.h};
    if (o.type==='path') attrs={d:o.d,transform:`translate(${o.x} ${o.y})`,stroke:'black','stroke-width':0.75,fill:'none'};
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    frag.append(el);
  }
  $('#overlay').replaceChildren(frag);
}
function refresh() {
  const id=++revision; clearTimeout(timer); status('');
  timer=setTimeout(async()=>{
    try { const f=values(), ops=await (await post('/api/layout',f)).json(); if(id===revision) paint(ops,f); }
    catch(e) { if(id===revision) status(msg('previewFailed',problem(e)),true); }
  },90);
}
$('#form').addEventListener('input',e=>{if(e.target===fields.stampName){legacyDetails=null;fitNameInputs();} if (e.target.type!=='file') refresh();});
enabled.oninput=()=>{ ++stampRevision; stampBusy=false; stampControls(); stampNotice(''); };
$('#removeStamp').onclick=()=>{ ++stampRevision; stampBusy=false; stampImage=''; $('#stampFile').value=''; stampNotice(''); stampControls(); refresh(); };
$('#chooseStamp').onclick=()=>$('#stampFile').click();
$('#chooseDiagram').onclick=()=>$('#diagramFile').click();
const stampTypes=['image/png','image/jpeg','image/webp'];
async function loadStamp(getSource, scenic=false) {
  const report=scenic?(m,err)=>announce('#scenicStatus',m,err):stampNotice;
  const job=++stampRevision; stampBusy=true; report(scenic?'scenicLoading':'reading');
  try {
    const source=await getSource();
    let src;
    if(source?.stampImage) src=source.stampImage;
    else {
      if (!source || !stampTypes.includes(source.type)) throw issue('pickStamp');
      src=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>fail(issue('readImage'));r.readAsDataURL(source);});
    }
    const img=new Image(); img.src=src; await img.decode().catch(()=>{throw issue('readImage');});
    if (job!==stampRevision) return;
    // 840 px gives >470 dpi at 4.5 cm; RGBA PNG still fits the 3 MiB limit.
    const ratio=Math.min(1,840/Math.max(img.naturalWidth,img.naturalHeight)), c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*ratio)); c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=c.getContext('2d'); ctx.imageSmoothingQuality='high'; ctx.drawImage(img,0,0,c.width,c.height);
    stampImage=c.toDataURL('image/png'); enabled.checked=true;
    if(scenic) { fields.postOffice.value=source.postOffice; $('#stampNames input[value="風景印"]').checked=true; $('#stampFile').value=''; stampNotice('added'); }
    stampControls(); refresh(); report(scenic?msg('scenicDone',source.postOffice):'added');
  } catch(e) { if(job===stampRevision) report(problem(e),true); }
  finally { if(job===stampRevision) stampBusy=false; else if(scenic) report(''); }
}
$('#scenicImport').onsubmit=async e=>{
  e.preventDefault(); const btn=$('#loadScenic'), url=$('#scenicUrl').value.trim(); btn.disabled=true;
  try { await loadStamp(async()=>(await post('/api/import-scenic',{url})).json(),true); }
  finally { btn.disabled=false; }
};
$('#loadImageUrl').onclick=()=>loadStamp(async()=>{
  const url=$('#imageUrl').value.trim(); if(!webImage(url)) throw issue('imageLink');
  return (await post('/api/resolve',{stampImage:url})).json();
});
$('#imageUrl').onkeydown=e=>{ if(e.key==='Enter'){e.preventDefault();$('#loadImageUrl').click();} };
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
  catch { throw issue('pasteKeys'); }
  for (const item of items) { const t=stampTypes.find(t=>item.types.includes(t)); if(t) return item.getType(t); }
  throw issue('clipboardEmpty');
});
$('#removeImage').onclick=()=>{++imageRevision; diagram=''; $('#diagramFile').value=''; $('#removeImage').hidden=true; refresh();};
$('#diagramFile').onchange=async e=>{
  const file=e.target.files[0], id=++imageRevision; if(!file) return;
  try {
    if(file.size>diagramLimit) throw issue('imageSize');
    if(!['image/png','image/jpeg'].includes(file.type)) throw issue('pickDiagram');
    const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(issue('readImage'));r.readAsDataURL(file);});
    const img=new Image(); img.src=url; await img.decode().catch(()=>{throw issue('readImage');});
    if(id!==imageRevision) return;
    diagram=url; $('#removeImage').hidden=false; refresh();
  } catch(err){if(id===imageRevision) { e.target.value=''; status(problem(err),true); }}
};
$('#import').onclick=()=>$('#jsonFile').click();
$('#openPdf').onclick=()=>$('#pdfFile').click();
$('#pdfFile').onchange=async e=>{
  const file=e.target.files[0]; if(!file) return;
  $('#form').inert=true; $('#scenicImport').inert=true;
  try {
    if(file.size>pdfLimit) throw issue('pdfSize');
    const s=await (await post('/api/open-pdf',file)).json();
    setForm(s.form); // self-contained: do not fetch the saved source URLs
    $('#scenicUrl').value=s.editor.scenicUrl; $('#imageUrl').value=s.editor.imageUrl;
    if(s.editor.hiddenStamp) {
      stampImage=s.editor.hiddenStamp.stampImage; size.value=s.editor.hiddenStamp.stampSizeCm;
      stampControls();
    }
    announce('#scenicStatus',''); refresh(); status(msg('pdfOpened',s.gitCommit?.slice(0,12)??msg('unknownRevision')));
  } catch(err){status(msg('importFailed',problem(err)),true);}
  finally { $('#form').inert=false; $('#scenicImport').inert=false; e.target.value=''; }
};
async function importForm(raw) {
  let f=raw;
  if(raw?.scenicUrl || webImage(raw?.stampImage)) {
    $('#form').inert=true; $('#scenicImport').inert=true; status(raw.scenicUrl?'scenicLoading':'reading');
    try { f=await (await post('/api/resolve',raw)).json(); }
    finally { $('#form').inert=false; $('#scenicImport').inert=false; }
  }
  setForm(f); $('#scenicUrl').value=raw?.scenicUrl||''; $('#imageUrl').value=webImage(raw?.stampImage)?raw.stampImage:''; refresh();
}
$('#jsonFile').onchange=async e=>{
  try { const file=e.target.files[0]; if(!file) return; if(file.size>bodyLimit) throw issue('jsonSize'); await importForm(JSON.parse((await file.text()).replace(/^\uFEFF/,''))); }
  catch(err){status(msg('importFailed',problem(err)),true);} finally{e.target.value='';}
};
$('#form').onsubmit=async e=>{
  e.preventDefault(); if(stampBusy) { status('wait'); return; } const btn=$('#pdf'); btn.disabled=true; status('saving');
  try {
    const f=values(), editor={scenicUrl:$('#scenicUrl').value,imageUrl:$('#imageUrl').value};
    if(!enabled.checked) editor.hiddenStamp={stampImage,stampSizeCm:size.validity.badInput?'':size.value};
    const blob=await (await post('/api/pdf',{...f,editor})).blob(); const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download=pdfFilename(f);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status('saved'); }
  catch(err){status(msg('pdfFailed',problem(err)),true);} finally{btn.disabled=false;}
};
try { await importForm(fromQuery(new URLSearchParams(location.hash.slice(1) || location.search))); } catch(e){status(msg('queryFailed',problem(e)),true);}
