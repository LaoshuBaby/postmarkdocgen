import fontkit from '@pdf-lib/fontkit';
import {asset} from '#platform';
import {issue} from './public/i18n.mjs';

// Local Node/CLI edition remains usable without a network connection.
const bytes=await asset('form-jp.ttf'), face=fontkit.create(bytes), widths=new Map();
export function advance(c) {
  if(!widths.has(c)) {
    const glyph=face.glyphForCodePoint(c.codePointAt(0));
    if(!glyph.id) throw issue('glyph',c);
    widths.set(c,glyph.advanceWidth/face.unitsPerEm);
  }
  return widths.get(c);
}
export async function pdfTextWriter(doc) {
  doc.registerFontkit(fontkit);
  const font=await doc.embedFont(bytes,{subset:true,features:{liga:false,kern:false}});
  return (page,o,y,color)=>page.drawText(o.text,{x:o.x,y,size:o.size,font,color});
}
