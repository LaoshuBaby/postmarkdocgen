import { readFileSync } from 'node:fs';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { normalize, stamps, officeStamps, officeName, kinds, diagramLimit } from './public/model.mjs';
import {issue,msg} from './public/i18n.mjs';

const asset = name => readFileSync(new URL(`./assets/${name}`, import.meta.url));
// Each source page retains text from only one band (none/header/label/body),
// so clipped-out text is not duplicated in selections or screen readers.
const reflowBands = asset('reflow-bands.pdf');
const exampleCard = asset('example-card.jpg');
const fontBytes = asset('form-jp.ttf');
const face = fontkit.create(fontBytes);
const widths = new Map();
const black = rgb(0, 0, 0);

// All positions are PDF points from the original MediaBox's TOP left;
// SVG can use them unchanged. Only the PDF writer flips the y axis.
function advance(c) {
  if (!widths.has(c)) {
    const glyph = face.glyphForCodePoint(c.codePointAt(0));
    if (!glyph.id) throw issue('glyph',c);
    widths.set(c, glyph.advanceWidth / face.unitsPerEm);
  }
  return widths.get(c);
}
const width = s => Array.from(s).reduce((n, c) => n + advance(c), 0);

function wrap(value, size, maxWidth) {
  const lines = [];
  for (const para of value.split('\n')) {
    let text = '', used = 0;
    for (const c of para) {
      const step = advance(c) * size;
      if (text && used + step > maxWidth) { lines.push(text); text = ''; used = 0; }
      text += c; used += step;
    }
    lines.push(text);
  }
  return lines;
}

function imageData(url) {
  const comma = url.indexOf(','), png = url.startsWith('data:image/png;');
  const buf = Buffer.from(url.slice(comma + 1), 'base64');
  if (!buf.length || buf.length > diagramLimit) throw issue('imageSize');
  if (png) {
    if (buf.length < 33 || buf.readBigUInt64BE() !== 0x89504e470d0a1a0an || buf.toString('ascii', 12, 16) !== 'IHDR') throw issue('corrupt','PNG');
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (!w || !h || w * h > 16000000) throw issue('pixels');
  } else if (buf.length < 4 || buf.readUInt16BE(0) !== 0xffd8) throw issue('corrupt','JPEG');
  return { buf, png };
}

// Reflow the printed choices as well as the two names. Each bracketed name gets
// the full cell width if it cannot stay with its label. Circle anchors travel
// with their labels. Coordinates also drive the browser preview.
function flexibleNames(f, ops, size=10.5) {
  const x0=211, right=532, top=180.02, oldEnd=236.78, leading=size*1.5;
  let x=x0, line=0;
  const entries=[];
  function newline() { x=x0; line++; }
  function run(s, mark) {
    const w=width(s)*size;
    if(x>x0 && x+w>right) newline();
    entries.push({s,x,line,w,mark}); x+=w;
  }
  function name(value) {
    if (!value?.trim()) return;
    const s=`（${value.trim()}）`;
    if (width(s)*size<=right-x0) { run(s); return; }
    if(x>x0) newline();
    const lines=wrap(s,size,right-x0);
    // Do not leave the closing bracket on a line by itself.
    if(lines.at(-1)==='）' && lines.length>1) {
      const prev=Array.from(lines.at(-2)); lines[lines.length-1]=prev.pop()+'）'; lines[lines.length-2]=prev.join('');
    }
    lines.forEach((s,i)=>{if(i) newline(); run(s);});
  }
  const office=officeName(f.postOffice);
  for (const stamp of stamps) {
    if(x>x0) run('・');
    const selected=f.stampNames.includes(stamp);
    run(stamp,selected);
    if(!selected) continue;
    if(officeStamps.includes(stamp)) name(office);
    if(stamp==='小型印') name(f.stampName || f.smallName);
    if(stamp==='その他') name(f.stampName || f.otherName);
  }
  // Keep the destination visible even on sheets that request only a pictorial postmark.
  if(office && !f.stampNames.some(s=>officeStamps.includes(s))) {
    newline(); for(const [i,s] of wrap(`取扱局：${office}`,size,right-x0).entries()) { if(i) newline(); run(s); }
  }
  const h=Math.max(oldEnd-top,(line+1)*leading+12), grow=h-(oldEnd-top);
  // With all three office-based stamps, a very long shared note prints three times.
  // Reserve room for the writing area before creating the template slices.
  if(grow>279 && size>6.5) return flexibleNames(f,ops,size-0.5);
  const firstY=top+(h-line*leading)/2+size*0.34;
  const lost=Math.max(0,grow-38); // use the unused foot margin before borrowing writing space
  function slice(part,sy,sh,y,height=sh,x=0,w=595.32) { ops.push({type:'slice',part,sy,sh,x,w,y,h:height}); }
  slice(1,0,top,0);                                      // unchanged header and applicant fields
  slice(0,top+1,2,top,h);                                // extend the empty cell colours and ruled edges
  slice(2,195,27,195+grow/2,27,62,138);                  // centre the original left-hand label
  const exampleTop=324.41, exampleEnd=471.43, reclaimed=f.showExample?0:exampleEnd-exampleTop;
  if (f.showExample && f.examplePosition==='corner') {
    slice(3,oldEnd,exampleEnd-oldEnd,oldEnd+grow); // the original printed example
  } else {
    slice(4,oldEnd,exampleTop-oldEnd,oldEnd+grow); // no hidden example text or image in the PDF
    if (f.showExample) {
      slice(0,463,2,exampleTop+grow,470.95-exampleTop); // grey band and its vertical rules
      slice(0,470.95,0.48,470.95+grow);
      const [cx,cy,position]=({right:[243.0,381.5,'真横（右側）'],below:[217.6,408.4,'真下'],'bottom-left':[200.45,408.4,'左下']})[f.examplePosition];
      const caption=(s,x,y,size)=>ops.push({type:'text',text:s,x,y:y+grow,size,w:width(s)*size});
      caption('（記入例）',62.42,336.29,11.04);
      ops.push({type:'exampleCard',x:170.4,y:341.65+grow,w:94.65,h:112.65});
      ops.push({type:'ellipse',cx,cy:cy+grow,rx:17.25,ry:17.62});
      const curve=f.examplePosition==='bottom-left'?'C32 20 66 7':'Q20 -30';
      ops.push({type:'path',x:cx+3,y:cy+grow,d:`M0 0 ${curve} ${294-cx} ${375-cy}`});
      caption(`切手の${position}に風景印を`,298.97,378.65,10.56);
      caption('記念押印してください。',298.97,394.49,10.56);
    }
  }
  slice(0,471.43,767.976-471.43,471.43+grow-reclaimed,767.976-471.43-lost+reclaimed);
  slice(0,767.976,1,767.976+grow-lost);                   // keep bottom rule thickness
  for(const {s,x,line,w,mark} of entries) {
    const y=firstY+line*leading;
    ops.push({type:'text',text:s,x,y,size,w});
    if(mark) ops.push({type:'ellipse',cx:x+w/2,cy:y-size*0.34,rx:w/2+2,ry:size*0.7});
  }
  return {grow,lost,reclaimed};
}

export function layout(input) {
  const f = normalize(input), ops = [];
  function text(value, x, y, box, preferred, centered, label) {
    if (!value) return;
    const units = width(value), size = Math.min(preferred, box / (units || 1));
    if (size < 6) throw issue('width',msg(label));
    const w = units * size;
    ops.push({ type:'text', text:value, x:x + (centered ? (box - w) / 2 : 0), y, size, w });
  }
  const {grow,lost,reclaimed}=flexibleNames(f,ops);
  text(f.name, 212, 143, 318, 12, false, 'name');
  text(f.phone, 212, 170.4, 318, 12, false, 'phone');
  const ring = ([cx,cy,rx,ry]) => ops.push({type:'ellipse',cx,cy,rx,ry});
  if (f.impression) ring([[233,257.9+grow,24.4,8.2],[288.1,257.9+grow,24.4,8.2]][kinds.indexOf(f.impression)]);

  let nextY = 480+grow-reclaimed;
  if (f.instructions) {
    const available = (f.diagram ? 150/279 : 1)*(279-lost+reclaimed);
    let lines, leading, size = 12;
    for (; size >= 8; size -= 0.5) {
      lines = wrap(f.instructions, size, 463); leading = size * 1.48;
      if (lines.length * leading <= available) break;
    }
    if (size < 8) throw issue('overflow');
    for (const line of lines) {
      if (line) ops.push({type:'text',text:line,x:65.5,y:nextY+size,size,w:width(line)*size});
      nextY += leading;
    }
    nextY += 4;
  }
  if (f.diagram) { imageData(f.diagram); ops.push({type:'image',source:'diagram',x:65.5,y:nextY,w:464,h:759+grow-lost-nextY}); }
  if (f.stampSizeCm) {
    const cm = 72 / 2.54, side = f.stampSizeCm * cm, tableTop = 124.58;
    const x = 56.64, y = Math.max(0.5 * cm, (tableTop - side) / 2);
    const dy = Math.max(0, y + side + 4 - tableTop);
    if (dy) {
      for (const o of ops) { if (o.type === 'ellipse') o.cy += dy; else o.y += dy; }
    }
    // Stroke is centred on the path; inset half a stroke so the outside edge is exact.
    const stroke = 0.6;
    ops.push({type:'rect',x:x+stroke/2,y:y+stroke/2,w:side-stroke,h:side-stroke,stroke});
    if (f.stampImage) {
      imageData(f.stampImage);
      ops.push({type:'image',source:'stampImage',x:x+2,y:y+2,w:side-4,h:side-4});
    }
  }
  return ops;
}

export async function renderPdf(input) {
  const f = normalize(input);
  if(!f.stampName && ((f.stampNames.includes('小型印') && !f.smallName) || (f.stampNames.includes('その他') && !f.otherName))) throw issue('needStampName');
  const ops = layout(f);
  const doc = await PDFDocument.load(reflowBands, {updateMetadata:false});
  const originals=doc.getPages(), source=originals[0], H=source.getHeight();
  const page=doc.addPage([source.getWidth(),H]);
  doc.registerFontkit(fontkit);
  const font = ops.some(o=>o.type==='text') ? await doc.embedFont(fontBytes, {subset:true, features:{liga:false, kern:false}}) : null;
  for (const o of ops) {
    if (o.type === 'slice') {
      const band=await doc.embedPage(originals[o.part],{left:o.x,right:o.x+o.w,bottom:H-o.sy-o.sh,top:H-o.sy});
      page.drawPage(band,{x:o.x,y:H-o.y-o.h,width:o.w,height:o.h});
    }
    if (o.type === 'rect') page.drawRectangle({x:o.x,y:H-o.y-o.h,width:o.w,height:o.h,borderColor:black,borderWidth:o.stroke});
    if (o.type === 'text') page.drawText(o.text, {x:o.x,y:H-o.y,size:o.size,font,color:black});
    if (o.type === 'exampleCard') page.drawImage(await doc.embedJpg(Uint8Array.from(exampleCard)),{x:o.x,y:H-o.y-o.h,width:o.w,height:o.h});
    if (o.type === 'path') page.drawSvgPath(o.d,{x:o.x,y:H-o.y,borderColor:black,borderWidth:0.75});
    if (o.type === 'ellipse') page.drawEllipse({x:o.cx,y:H-o.cy,xScale:o.rx,yScale:o.ry,borderColor:black,borderWidth:0.85});
    if (o.type === 'image') {
      const {buf,png} = imageData(f[o.source]);
      let img;
      try { img = png ? await doc.embedPng(buf) : await doc.embedJpg(Uint8Array.from(buf)); }
      catch { throw issue('decode'); }
      const {width,height} = img.scaleToFit(o.w,o.h);
      page.drawImage(img,{x:o.x+(o.w-width)/2,y:H-o.y-(o.h+height)/2,width,height});
    }
  }
  originals.forEach(()=>doc.removePage(0));
  return Buffer.from(await doc.save());
}
