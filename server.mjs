import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { layout, renderPdf } from './render.mjs';
import { fromQuery, bodyLimit } from './public/model.mjs';

const files = new Map([
  ['/', ['public/index.html','text/html; charset=utf-8']],
  ['/app.mjs',['public/app.mjs','text/javascript; charset=utf-8']],
  ['/model.mjs',['public/model.mjs','text/javascript; charset=utf-8']],
  ['/style.css',['public/style.css','text/css; charset=utf-8']],
  ['/original.svg',['assets/original.svg','image/svg+xml']],
  ['/form-jp.ttf',['assets/form-jp.ttf','font/ttf']]
]);
export function createServer() {
  return http.createServer(async (req,res) => {
    const fail = (code, message) => { res.writeHead(code, {'Content-Type':'text/plain; charset=utf-8'}); res.end(message); };
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host || '')) return fail(403,'仅限 localhost。');
    if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return fail(403,'仅接受本站请求。');
    try {
      const {pathname,searchParams} = new URL(req.url,`http://${req.headers.host}`);
      if (req.method === 'GET' && files.has(pathname)) {
        const [path,type] = files.get(pathname);
        const bytes = await readFile(new URL(path,import.meta.url));
        res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
        if (pathname !== '/') res.setHeader('Cache-Control','private, max-age=300');
        res.writeHead(200,{'Content-Type':type}); res.end(bytes); return;
      }
      const pdf = pathname === '/api/pdf';
      if (!pdf && pathname !== '/api/layout') return fail(404,'Not found');
      let input;
      if (req.method === 'POST') {
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415,'需要 application/json。');
        const chunks = []; let length = 0;
        for await (const chunk of req) { length += chunk.length; if (length > bodyLimit) return fail(413,'表单过大。'); chunks.push(chunk); }
        input = JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/,''));
      } else if (pdf && req.method === 'GET') input = fromQuery(searchParams);
      else return fail(405,'Method not allowed');
      if (pdf) {
        const bytes = await renderPdf(input);
        res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="oshiin.pdf"; filename*=UTF-8''${encodeURIComponent('押印指示書.pdf')}`}); res.end(bytes);
      } else { const ops = layout(input); res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(ops)); }
    } catch (e) { fail(400, e.message); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4173), app = createServer();
  const open = process.platform === 'win32' && process.argv.includes('--open');
  const urlFor = p => `http://127.0.0.1:${p}/`;
  function openBrowser(url) {
    execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},err=>{
      if (err) { console.error(`未能打开默认浏览器，请手动打开 ${url}`); process.exitCode=1; }
    });
  }
  app.on('error', async e => {
    if (e.code === 'EADDRINUSE' && open) {
      const url=urlFor(port);
      try {
        const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(2000)});
        if (r.ok && await r.text() === await readFile(new URL('./public/index.html',import.meta.url),'utf8')) {
          console.log(`填表服务已在运行，正在打开 ${url}`); openBrowser(url); return;
        }
      } catch { /* A busy port is not necessarily this application. */ }
    }
    console.error(e.code === 'EADDRINUSE' ? `端口 ${port} 已被占用，无法启动填表服务。` : e.message); process.exitCode=1;
  });
  app.listen(port,'127.0.0.1',()=>{
    const url=urlFor(app.address().port);
    console.log(`電子押印指示書 · ${url}   (Ctrl+C 停止)`);
    if (open) openBrowser(url);
  });
}
