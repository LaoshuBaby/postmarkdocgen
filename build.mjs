import {build} from 'esbuild';
import {mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {currentCommit} from './platform.mjs';
import {text} from './public/i18n.mjs';
import fontkit from '@pdf-lib/fontkit';

const path=file=>fileURLToPath(new URL(file,import.meta.url));
const out=path('./dist/');
const site=new URL('https://postmarkdocgen.laoshubaby.moe/');
// The browser needs glyph advances (not outlines) to wrap text. Coalesce
// consecutive codepoints with equal widths; keep gaps so missing glyphs still warn.
const face=fontkit.create(await readFile(path('assets/form-jp.ttf'))), metrics=[];
if(face.unitsPerEm!==1000) throw Error('Unexpected FormJP units per em');
function append(end,width) {
  if(metrics.length && metrics.at(-1)===width) metrics[metrics.length-2]=end;
  else metrics.push(end,width);
}
let last=-1;
for(const cp of [...new Set(face.characterSet)].sort((a,b)=>a-b)) {
  if(cp>last+1) append(cp-1,-1);
  const glyph=face.glyphForCodePoint(cp);
  append(cp,glyph.id?glyph.advanceWidth:-1); last=cp;
}
await rm(out,{recursive:true,force:true}); await mkdir(out,{recursive:true});
await build({absWorkingDir:path('./'),entryPoints:['public/app.mjs'],outdir:out,format:'esm',bundle:true,splitting:true,
  platform:'browser',target:'es2022',minify:true,legalComments:'eof',outExtension:{'.js':'.mjs'},
  define:{BUILD_COMMIT:JSON.stringify(await currentCommit()),FORM_METRICS:JSON.stringify(metrics)},
  plugins:[{name:'browser-operations',setup(b){b.onResolve({filter:/^\.\/operations\.mjs$/},()=>({path:path('./static/operations.mjs')}));}}]});
let html=await readFile(path('public/index.html'),'utf8');
html=html.replace('data-t="localPrivacy"','data-t="webPrivacy"').replace(text('ja','localPrivacy'),text('ja','webPrivacy'));
await writeFile(path('dist/index.html'),html);
for(const file of ['public/style.css',...['reflow-bands.pdf','form-jp.ttf','example-card.jpg','original.svg','OFL.txt','favicon.ico','favicon.png','apple-touch-icon.png','og-image.png'].map(f=>'assets/'+f)])
  await copyFile(path(file),path('dist/'+file.split('/').pop()));
// The language switch and all prefilled forms share a single public page.
await writeFile(path('dist/sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site.href}</loc></url>\n</urlset>\n`);
await writeFile(path('dist/robots.txt'),`User-agent: *\nAllow: /\nDisallow: /imports/\nDisallow: /api/\n\nSitemap: ${new URL('sitemap.xml',site).href}\n`);
await writeFile(path('dist/CNAME'),`${site.hostname}\n`);
console.log('Built dist/');
