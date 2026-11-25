import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { keys, diagramLimit } from './public/model.mjs';
import { renderPdf } from './render.mjs';

try {
  const {values} = parseArgs({options:{
    ...Object.fromEntries(keys.map(k=>[k,{type:'string',multiple:k==='stampNames'}])),
    input:{type:'string',short:'i'},output:{type:'string',short:'o'},help:{type:'boolean',short:'h'}
  }});
  if (values.help) console.log(`node cli.mjs [--input form.json] [--output form.pdf]
可直接覆盖字段：${keys.map(k=>'--'+k).join(' ')}
--stampNames 可重复；--diagram 和 --stampImage 可指定 PNG/JPEG 文件路径或 data URL。无字段即输出原版空表。`);
  else {
    const {input,output='押印指示書-出力.pdf',help,...overrides} = values;
    const base = input ? JSON.parse((await readFile(input,'utf8')).replace(/^\uFEFF/,'')) : {};
    if (!base || typeof base !== 'object' || Array.isArray(base)) throw Error('输入 JSON 必须是对象。');
    for (const key of ['diagram','stampImage']) if (overrides[key] && !overrides[key].startsWith('data:')) {
      const bytes = await readFile(overrides[key]);
      if (bytes.length > diagramLimit) throw Error('每张图片不能超过 3 MiB。');
      overrides[key] = `data:image/${bytes[0]===0x89?'png':'jpeg'};base64,${bytes.toString('base64')}`;
    }
    const bytes = await renderPdf({...base,...overrides});
    await writeFile(output,bytes); console.log(`${resolve(output)} (${bytes.length} bytes)`);
  }
} catch (e) { console.error(e.message); process.exitCode=1; }
