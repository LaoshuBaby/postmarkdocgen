import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { layout, renderPdf } from './render.mjs';
import { fromQuery, pdfFilename, bodyLimit, pdfLimit } from './public/model.mjs';
import {readFormPdf,sourceFields} from './editable-pdf.mjs';
import {resolveForm} from './imports.mjs';
import {locales,msg,text,problem} from './public/i18n.mjs';
import {importScenic} from './scenic.mjs';
import {currentCommit} from './platform.mjs';

const files = new Map([
  ['/', ['public/index.html','text/html; charset=utf-8']],
  ['/app.mjs',['public/app.mjs','text/javascript; charset=utf-8']],
  ['/operations.mjs',['public/operations.mjs','text/javascript; charset=utf-8']],
  ['/model.mjs',['public/model.mjs','text/javascript; charset=utf-8']],
  ['/i18n.mjs',['public/i18n.mjs','text/javascript; charset=utf-8']],
  ['/style.css',['public/style.css','text/css; charset=utf-8']],
  ['/favicon.ico',['assets/favicon.ico','image/x-icon']],
  ['/favicon.png',['assets/favicon.png','image/png']],
  ['/apple-touch-icon.png',['assets/apple-touch-icon.png','image/png']],
  ['/og-image.png',['assets/og-image.png','image/png']],
  ['/original.svg',['assets/original.svg','image/svg+xml']],
  ['/example-card.jpg',['assets/example-card.jpg','image/jpeg']],
  ['/form-jp.ttf',['assets/form-jp.ttf','font/ttf']]
]);
export function createServer() {
  return http.createServer(async (req,res) => {
    const fail = (code, value) => {
      const tag=(req.headers['accept-language']||'').split(/[-,;]/)[0].toLowerCase();
      const lang=locales.includes(tag)?tag:'ja', notice=typeof value==='string'?msg(value):value;
      const json=req.headers.accept?.includes('application/json'), message=text(lang,notice);
      res.writeHead(code,{'Content-Type':(json?'application/json':'text/plain')+'; charset=utf-8','Content-Language':lang});
      res.end(json?JSON.stringify({error:notice,message}):message);
    };
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host || '')) return fail(403,'local');
    if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return fail(403,'origin');
    try {
      const {pathname,searchParams} = new URL(req.url,`http://${req.headers.host}`);
      if (req.method === 'GET' && files.has(pathname)) {
        const [path,type] = files.get(pathname);
        const bytes = await readFile(new URL(path,import.meta.url));
        res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: https://laoshubaby.oss-cn-beijing.aliyuncs.com/static/img/; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
        if (pathname === '/original.svg' || pathname === '/form-jp.ttf') res.setHeader('Cache-Control','private, max-age=300');
        res.writeHead(200,{'Content-Type':type}); res.end(bytes); return;
      }
      if (req.method === 'GET' && pathname === '/api/version') {
        res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({gitCommit:await currentCommit()})); return;
      }
      const pdf = pathname === '/api/pdf';
      const scenic=pathname==='/api/import-scenic';
      const resolve=pathname==='/api/resolve', opening=pathname==='/api/open-pdf';
      if (!pdf && !scenic && !resolve && !opening && pathname !== '/api/layout') return fail(404,'notFound');
      let input;
      if (req.method === 'POST') {
        if (req.headers['content-type']?.split(';')[0] !== (opening?'application/pdf':'application/json')) return fail(415,opening?'pdfInvalid':'contentType');
        const chunks = []; let length = 0;
        for await (const chunk of req) { length += chunk.length; if (length > (opening?pdfLimit:scenic?8192:bodyLimit)) return fail(413,opening?'pdfSize':'large'); chunks.push(chunk); }
        const bytes=Buffer.concat(chunks);
        if(opening) {
          const state=await readFormPdf(bytes);
          res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(state)); return;
        }
        input = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
      } else if (pdf && req.method === 'GET') input = fromQuery(searchParams);
      else return fail(405,'method');
      if (pdf) {
        if(!input || typeof input!=='object' || Array.isArray(input)) return fail(400,'object');
        let {editor,...raw}=input;
        const f=await resolveForm(raw), source=sourceFields(raw);
        if(source.stampSourceUrl && editor && typeof editor==='object' && !Array.isArray(editor)) editor={...editor,stampSourceUrl:source.stampSourceUrl};
        const bytes=await renderPdf(f,editor??source);
        const filename=encodeURIComponent(pdfFilename(f)).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
        res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="oshiin.pdf"; filename*=UTF-8''${filename}`}); res.end(bytes);
      } else { const result=scenic?await importScenic(input?.url):resolve?await resolveForm(input):layout(await resolveForm(input)); res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(result)); }
    } catch (e) { fail(400, problem(e)); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4173), app = createServer();
  const open = process.platform === 'win32' && process.argv.includes('--open');
  const urlFor = p => `http://127.0.0.1:${p}/`;
  function openBrowser(url) {
    execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},err=>{
      if (err) { console.error(`ブラウザーで ${url} を開いてください。`); process.exitCode=1; }
    });
  }
  app.on('error', async e => {
    if (e.code === 'EADDRINUSE' && open) {
      const url=urlFor(port);
      try {
        const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(2000)});
        if (r.ok && await r.text() === await readFile(new URL('./public/index.html',import.meta.url),'utf8')) {
          console.log(`起動済みです。${url} を開きます。`); openBrowser(url); return;
        }
      } catch { /* A busy port is not necessarily this application. */ }
    }
    console.error(e.code === 'EADDRINUSE' ? `ポート ${port} は使用中です。` : e.message); process.exitCode=1;
  });
  app.listen(port,'127.0.0.1',()=>{
    const url=urlFor(app.address().port);
    console.log(`電子押印指示書 · ${url}   (Ctrl+C で停止)`);
    if (open) openBrowser(url);
  });
}
