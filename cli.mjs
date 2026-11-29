import { readFile, writeFile, stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { keys, sourceKeys, pdfFilename, diagramLimit,pdfLimit,inlineStamp,webImage } from './public/model.mjs';
import {readFormPdf,sourceFields} from './editable-pdf.mjs';
import {resolveForm} from './imports.mjs';
import { renderPdf } from './render.mjs';
import {locales,text,issue,problem} from './public/i18n.mjs';

let lang='ja';
try {
  const {values} = parseArgs({options:{
    ...Object.fromEntries(sourceKeys.map(k=>[k,{type:'string',multiple:k==='stampNames'}])),
    input:{type:'string',short:'i'},output:{type:'string',short:'o'},help:{type:'boolean',short:'h'},lang:{type:'string',default:'ja'}
  }});
  if (!locales.includes(values.lang)) throw issue('enum','--lang',locales.join(' / '));
  lang=values.lang;
  if (values.help) console.log(`node cli.mjs [--input form.json|form.pdf] [--output form.pdf] [--lang ja|zh|en]
${text(lang,'cliFields')} ${[...keys,'scenicUrl'].map(k=>'--'+k).join(' ')}
${text(lang,'cliUsage')}`);
  else {
    const {input,output,help,lang:_,...overrides} = values;
    let base={}, previous;
    if(input && /\.pdf$/i.test(input)) {
      if((await stat(input)).size>pdfLimit) throw issue('pdfSize');
      previous=await readFormPdf(await readFile(input)); base=previous.form;
    } else if(input) base=JSON.parse((await readFile(input,'utf8')).replace(/^\uFEFF/,''));
    if (!base || typeof base !== 'object' || Array.isArray(base)) throw issue('object');
    if(overrides.stampImage) overrides.stampImage=inlineStamp(overrides.stampImage);
    for (const key of ['diagram','stampImage']) if (overrides[key] && !overrides[key].startsWith('data:') && !(key==='stampImage' && webImage(overrides[key]))) {
      const bytes = await readFile(overrides[key]);
      if (bytes.length > diagramLimit) throw issue('imageSize');
      overrides[key] = `data:image/${bytes[0]===0x89?'png':'jpeg'};base64,${bytes.toString('base64')}`;
    }
    const raw={...base,...overrides};
    if(previous?.editor.hiddenStamp && overrides.stampSizeCm && !('stampImage' in overrides)) raw.stampImage=previous.editor.hiddenStamp.stampImage;
    const source=sourceFields(raw), editor=previous?{...previous.editor}:source;
    if('stampImage' in overrides) { editor.imageUrl=webImage(overrides.stampImage)?overrides.stampImage:''; editor.stampSourceUrl=source.stampSourceUrl; delete editor.hiddenStamp; }
    if('scenicUrl' in overrides) {
      editor.scenicUrl=overrides.scenicUrl;
      if(!raw.stampImage) { editor.stampSourceUrl=source.stampSourceUrl; delete editor.hiddenStamp; }
    }
    const f=await resolveForm(raw), bytes=await renderPdf(f,editor);
    let target=output??pdfFilename(f);
    if(output!==undefined) await writeFile(target,bytes);
    else {
      const stem=target.slice(0,-4);
      for(let n=2;;n++) {
        try { await writeFile(target,bytes,{flag:'wx'}); break; }
        catch(e) { if(e.code!=='EEXIST') throw e; target=`${stem} (${n}).pdf`; }
      }
    }
    console.log(`${resolve(target)} (${bytes.length} bytes)`);
  }
} catch (e) { console.error(e.notice || e instanceof SyntaxError ? text(lang,problem(e)) : e.message); process.exitCode=1; }
