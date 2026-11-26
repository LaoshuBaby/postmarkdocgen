import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { keys, inputKeys, diagramLimit } from './public/model.mjs';
import { renderPdf } from './render.mjs';
import {locales,text,issue,problem} from './public/i18n.mjs';

let lang='ja';
try {
  const {values} = parseArgs({options:{
    ...Object.fromEntries(inputKeys.map(k=>[k,{type:'string',multiple:k==='stampNames'}])),
    input:{type:'string',short:'i'},output:{type:'string',short:'o'},help:{type:'boolean',short:'h'},lang:{type:'string',default:'ja'}
  }});
  if (!locales.includes(values.lang)) throw issue('enum','--lang',locales.join(' / '));
  lang=values.lang;
  if (values.help) console.log(`node cli.mjs [--input form.json] [--output form.pdf] [--lang ja|zh|en]
${text(lang,'cliFields')} ${keys.map(k=>'--'+k).join(' ')}
${text(lang,'cliUsage')}`);
  else {
    const {input,output='押印指示書-出力.pdf',help,lang:_,...overrides} = values;
    const base = input ? JSON.parse((await readFile(input,'utf8')).replace(/^\uFEFF/,'')) : {};
    if (!base || typeof base !== 'object' || Array.isArray(base)) throw issue('object');
    for (const key of ['diagram','stampImage']) if (overrides[key] && !overrides[key].startsWith('data:')) {
      const bytes = await readFile(overrides[key]);
      if (bytes.length > diagramLimit) throw issue('imageSize');
      overrides[key] = `data:image/${bytes[0]===0x89?'png':'jpeg'};base64,${bytes.toString('base64')}`;
    }
    const bytes = await renderPdf({...base,...overrides});
    await writeFile(output,bytes); console.log(`${resolve(output)} (${bytes.length} bytes)`);
  }
} catch (e) { console.error(e.notice || e instanceof SyntaxError ? text(lang,problem(e)) : e.message); process.exitCode=1; }
