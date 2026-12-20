import {asset} from '#platform';
import {advance,pdfTextWriter} from '#form-font';
import { normalize, stamps, officeStamps, officeName, kinds, requestsFirstDay, examplePositions, exampleStamp, diagramLimit } from './public/model.mjs';
import {issue,msg} from './public/i18n.mjs';

// Each source page retains text from only one band (none/header/label/body),
// so clipped-out text is not duplicated in selections or screen readers.
let pdfAssets;

// All positions are PDF points from the original MediaBox's TOP left;
// SVG can use them unchanged. Only the PDF writer flips the y axis.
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
  let buf;
  try { buf=Uint8Array.from(atob(url.slice(comma+1)),c=>c.charCodeAt(0)); } catch { throw issue('decode'); }
  const view=new DataView(buf.buffer);
  if (!buf.length || buf.length > diagramLimit) throw issue('imageSize');
  if (png) {
    if (buf.length < 33 || view.getBigUint64(0) !== 0x89504e470d0a1a0an || view.getUint32(12)!==0x49484452) throw issue('corrupt','PNG');
    const w=view.getUint32(16), h=view.getUint32(20);
    if (!w || !h || w * h > 16000000) throw issue('pixels');
  } else if (buf.length < 4 || view.getUint16(0) !== 0xffd8) throw issue('corrupt','JPEG');
  return { buf, png };
}

// Reflow the printed choices as well as the two names. Each bracketed name gets
// the full cell width if it cannot stay with its label. Circle anchors travel
// with their labels. Coordinates also drive the browser preview.
function flexibleNames(f, ops, tableOffset, size=10.5) {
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
  function detail(label,value) {
    if(!value) return;
    for(const s of wrap(`${label}：${value}`,size,right-x0)) { newline(); run(s); }
  }
  if(requestsFirstDay(f.stampNames)) detail('切手名',f.issueName);
  if(!f.stampNames.some(s=>officeStamps.includes(s))) detail('取扱局',office);
  const h=Math.max(oldEnd-top,(line+1)*leading+12), grow=h-(oldEnd-top);
  // With all three office-based stamps, a very long shared note prints three times.
  // Reserve room for the writing area before creating the template slices.
  if(grow>279 && size>6.5) return flexibleNames(f,ops,tableOffset,size-0.5);
  const firstY=top+(h-line*leading)/2+size*0.34;
  // When the credit is visible, the stamp and name rows share the 38 pt bottom margin.
  const lost=Math.max(0,grow+(f.showCredit ? tableOffset : 0)-38);
  function slice(part,sy,sh,y,height=sh,x=0,w=595.32) { ops.push({type:'slice',part,sy,sh,x,w,y,h:height}); }
  slice(1,0,top,0);                                      // unchanged header and applicant fields
  slice(0,top+1,2,top,h);                                // extend the empty cell colours and ruled edges
  slice(2,195,27,195+grow/2,27,62,138);                  // centre the original left-hand label
  const exampleTop=324.41, exampleEnd=471.43, reclaimed=f.showExample?0:exampleEnd-exampleTop;
  slice(4,oldEnd,exampleTop-oldEnd,oldEnd+grow); // excludes the source form's fixed example caption
  if (f.showExample) {
    slice(0,463,2,exampleTop+grow,470.95-exampleTop);
    slice(0,470.95,0.48,470.95+grow);
    const [dx,dy]=examplePositions[f.examplePosition];
    // The stamp sits high on the card. Keep the upper circles inside its border.
    const cx=217.6+dx*(dy===0?25.4:17.15), cy=[361,381.5,408.4][dy+1];
    const caption=(s,x,y,size)=>ops.push({type:'text',text:s,x,y:y+grow,size,w:width(s)*size});
    caption('（記入例）',62.42,336.29,11.04);
    ops.push({type:'rect',x:171.5,y:342.55+grow,w:92.5,h:110.2,stroke:1,fill:'white'});
    ops.push({type:'exampleStamp',x:201.6,y:363.5+grow});
    ops.push({type:'ellipse',cx,cy:cy+grow,rx:17.25,ry:17.62});
    // Route the leader around the stamp rather than through the denomination.
    const curve=dy<0?'Q35 -22':f.examplePosition==='left'?'C-3 56 76 70':f.examplePosition==='bottom-left'?'C32 20 66 7':'Q20 -30';
    ops.push({type:'path',x:cx+3,y:cy+grow,d:`M0 0 ${curve} ${294-cx} ${375-cy}`});
    caption('こちらにご押印をお願いいたします。',298.97,378.65,10.56);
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
  const cm = 72 / 2.54, side = f.stampSizeCm * cm, tableTop = 124.58;
  const stampY = Math.max(0.5 * cm, (tableTop - side) / 2);
  const dy = Math.max(0, stampY + side + 4 - tableTop);
  const {grow,lost,reclaimed}=flexibleNames(f,ops,dy);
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
    const x = 56.64, y = stampY;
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
  if (f.showCredit) {
    const credit='本依頼書は「電子押印指示書作成」を使用して作成しました。';
    const size=7, w=width(credit)*size;
    ops.push({type:'text',text:credit,x:538.68-w,y:819,size,w});
  }
  return ops;
}

export async function renderPdf(input,editor) {
  const f = normalize(input);
  if(requestsFirstDay(f.stampNames) && !f.issueName) throw issue('issueRequired');
  const ops = layout(f);
  pdfAssets??=Promise.all([import('pdf-lib'),import('./editable-pdf.mjs'),asset('reflow-bands.pdf')]).catch(e=>{pdfAssets=undefined;throw e;});
  const [{PDFDocument,rgb,StandardFonts,pushGraphicsState,popGraphicsState,concatTransformationMatrix},{attachForm},reflowBands]=await pdfAssets;
  const black=rgb(0,0,0);
  const doc = await PDFDocument.load(reflowBands, {updateMetadata:false});
  const originals=doc.getPages(), source=originals[0], H=source.getHeight();
  const page=doc.addPage([source.getWidth(),H]);
  const writeText=await pdfTextWriter(doc,ops);
  for (const o of ops) {
    if (o.type === 'slice') {
      const band=await doc.embedPage(originals[o.part],{left:o.x,right:o.x+o.w,bottom:H-o.sy-o.sh,top:H-o.sy});
      page.drawPage(band,{x:o.x,y:H-o.y-o.h,width:o.w,height:o.h});
    }
    if (o.type === 'rect') page.drawRectangle({x:o.x,y:H-o.y-o.h,width:o.w,height:o.h,borderColor:black,borderWidth:o.stroke,color:o.fill==='white'?rgb(1,1,1):undefined});
    if (o.type === 'text') writeText(page,o,H-o.y,black);
    if (o.type === 'exampleStamp') {
      const {path,color,text,textWidth,textX,baseline,size}=exampleStamp;
      page.drawSvgPath(path,{x:o.x,y:H-o.y,color:rgb(...color.map(c=>c/255))});
      const font=await doc.embedFont(StandardFonts.HelveticaBold);
      // Match SVG textLength: keep the height and fit the digits horizontally.
      const scaleX=textWidth/font.widthOfTextAtSize(text,size);
      page.pushOperators(pushGraphicsState(),concatTransformationMatrix(scaleX,0,0,1,o.x+textX,H-o.y-baseline));
      page.drawText(text,{x:0,y:0,font,size,color:black});
      page.pushOperators(popGraphicsState());
    }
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
  await attachForm(doc,f,editor);
  return doc.save();
}
