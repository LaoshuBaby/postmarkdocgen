import { readFileSync } from 'node:fs';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { normalize, stamps, kinds, diagramLimit } from './public/model.mjs';

const asset = name => readFileSync(new URL(`./assets/${name}`, import.meta.url));
const original = asset('original.pdf');
const fontBytes = asset('form-jp.ttf');
const face = fontkit.create(fontBytes);
const widths = new Map();
const black = rgb(0, 0, 0);

// All positions are PDF points from the original MediaBox's TOP left;
// SVG can use them unchanged. Only the PDF writer flips the y axis.
function advance(c) {
  if (!widths.has(c)) {
    const glyph = face.glyphForCodePoint(c.codePointAt(0));
    if (!glyph.id) throw Error(`表单字体没有「${c}」字形，请换用其他字符，或在位置图中提供。`);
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
  if (!buf.length || buf.length > diagramLimit) throw Error('每张图片不能超过 3 MiB。');
  if (png) {
    if (buf.length < 33 || buf.readBigUInt64BE() !== 0x89504e470d0a1a0an || buf.toString('ascii', 12, 16) !== 'IHDR') throw Error('PNG 文件损坏或格式不符。');
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (!w || !h || w * h > 16000000) throw Error('PNG 像素数需在 1 至 1600 万之间。');
  } else if (buf.length < 4 || buf.readUInt16BE(0) !== 0xffd8) throw Error('JPEG 文件损坏或格式不符。');
  return { buf, png };
}

export function layout(input) {
  const f = normalize(input), ops = [];
  function text(value, x, y, box, preferred, centered, label) {
    if (!value) return;
    const units = width(value), size = Math.min(preferred, box / (units || 1));
    if (size < 6) throw Error(`${label}太长，无法在原件栏宽内清晰显示，请缩短。`);
    const w = units * size;
    ops.push({ type:'text', text:value, x:x + (centered ? (box - w) / 2 : 0), y, size, w });
  }
  text(f.name, 212, 143, 318, 12, false, '姓名');
  text(f.phone, 212, 170.4, 318, 12, false, '电话');
  text(f.smallName, 300, 204.5, 96, 10.5, true, '小型印名称');
  text(f.otherName, 256, 220.34, 118, 10.5, true, '其他日付印名称');
  const ring = ([cx,cy,rx,ry]) => ops.push({type:'ellipse',cx,cy,rx,ry});
  const stampRings = [[227.6,200.2,19.1,7.7],[271.6,200.2,19.1,7.7],[461.4,200.2,49.1,7.7],[227.6,216.1,19.1,7.7]];
  for (const s of f.stampNames) ring(stampRings[stamps.indexOf(s)]);
  if (f.impression) ring([[233,257.9,24.4,8.2],[288.1,257.9,24.4,8.2]][kinds.indexOf(f.impression)]);

  let nextY = 480;
  if (f.instructions) {
    const available = f.diagram ? 150 : 279;
    let lines, leading, size = 12;
    for (; size >= 8; size -= 0.5) {
      lines = wrap(f.instructions, size, 463); leading = size * 1.48;
      if (lines.length * leading <= available) break;
    }
    if (size < 8) throw Error('押印说明放不下，请缩短文字或减少空行。');
    for (const line of lines) {
      if (line) ops.push({type:'text',text:line,x:65.5,y:nextY+size,size,w:width(line)*size});
      nextY += leading;
    }
    nextY += 4;
  }
  if (f.diagram) { imageData(f.diagram); ops.push({type:'image',source:'diagram',x:65.5,y:nextY,w:464,h:759-nextY}); }
  if (f.stampSizeCm) {
    const cm = 72 / 2.54, side = f.stampSizeCm * cm, tableTop = 124.58;
    const x = 56.64, y = Math.max(0.5 * cm, (tableTop - side) / 2);
    const dy = Math.max(0, y + side + 4 - tableTop);
    if (dy) {
      for (const o of ops) { if (o.type === 'ellipse') o.cy += dy; else o.y += dy; }
      ops.unshift({type:'templateOffset',dy});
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
  const f = normalize(input), ops = layout(f);
  if (!ops.length) return original;
  const doc = await PDFDocument.load(original, {updateMetadata:false});
  const page = doc.getPage(0), H = page.getHeight();
  doc.registerFontkit(fontkit);
  const font = ops.some(o=>o.type==='text') ? await doc.embedFont(fontBytes, {subset:true, features:{liga:false, kern:false}}) : null;
  for (const o of ops) {
    if (o.type === 'templateOffset') { page.translateContent(0,-o.dy); page.resetPosition(); }
    if (o.type === 'rect') page.drawRectangle({x:o.x,y:H-o.y-o.h,width:o.w,height:o.h,borderColor:black,borderWidth:o.stroke});
    if (o.type === 'text') page.drawText(o.text, {x:o.x,y:H-o.y,size:o.size,font,color:black});
    if (o.type === 'ellipse') page.drawEllipse({x:o.cx,y:H-o.cy,xScale:o.rx,yScale:o.ry,borderColor:black,borderWidth:0.85});
    if (o.type === 'image') {
      const {buf,png} = imageData(f[o.source]);
      let img;
      try { img = png ? await doc.embedPng(buf) : await doc.embedJpg(Uint8Array.from(buf)); }
      catch { throw Error('图片解析失败，请重新保存为 PNG 或 JPEG。'); }
      const {width,height} = img.scaleToFit(o.w,o.h);
      page.drawImage(img,{x:o.x+(o.w-width)/2,y:H-o.y-(o.h+height)/2,width,height});
    }
  }
  return Buffer.from(await doc.save());
}
