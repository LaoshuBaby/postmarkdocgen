import {build} from 'esbuild';
import {mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {currentCommit} from './platform.mjs';
import {text} from './public/i18n.mjs';

const path=file=>fileURLToPath(new URL(file,import.meta.url));
const out=path('./dist/');
await rm(out,{recursive:true,force:true}); await mkdir(out,{recursive:true});
await build({absWorkingDir:path('./'),entryPoints:['public/app.mjs'],outdir:out,format:'esm',bundle:true,splitting:true,
  platform:'browser',target:'es2022',minify:true,legalComments:'eof',outExtension:{'.js':'.mjs'},
  define:{BUILD_COMMIT:JSON.stringify(await currentCommit())},
  plugins:[{name:'browser-operations',setup(b){b.onResolve({filter:/^\.\/operations\.mjs$/},()=>({path:path('./static/operations.mjs')}));}}]});
let html=await readFile(path('public/index.html'),'utf8');
html=html.replace('data-t="localPrivacy"','data-t="webPrivacy"').replace(text('ja','localPrivacy'),text('ja','webPrivacy'));
await writeFile(path('dist/index.html'),html);
for(const file of ['public/style.css',...['reflow-bands.pdf','form-jp.ttf','example-card.jpg','original.svg','OFL.txt'].map(f=>'assets/'+f)])
  await copyFile(path(file),path('dist/'+file.split('/').pop()));
console.log('Built dist/');
