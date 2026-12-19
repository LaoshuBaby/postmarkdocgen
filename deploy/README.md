# 部署说明

线上版是纯静态网页：`npm run build` 生成的 `dist/` 由一个 Caddy Docker 容器提供，前面再挂一个负责 HTTPS 的反向代理。表单、预览和 PDF 都在浏览器里处理，服务器不保存用户数据。

## 结构

```
访客 ──HTTPS──▶ 入口反向代理（证书、域名）──▶ 127.0.0.1:14173 本站 Caddy 容器 ──▶ site/current/（dist 的内容）
```

| 文件 | 作用 |
|---|---|
| `compose.yaml` | 本站容器。只读根文件系统、去掉全部 capability、非 root 用户、限内存和 CPU；挂载 `Caddyfile`、`site/` 和日志目录 |
| `Caddyfile` | 本站 Caddy 配置：只监听本机 14173 端口、安全响应头（CSP 等）、访问日志，以及日本邮政风景印导入的只读转发路由 |
| `edge.caddy` | 入口 Caddy 的站点块示例，把域名转发到 14173。换成自己的域名后追加到入口配置 |

风景印导入路由只转发两类路径：详情页（`/imports/jp/detail/<数字 id>`）和戳图（`/imports/jp/kitte_hagaki/stamp/preview/img/fuke/…`）。请求头全部去掉，不带 Cookie。

## 首次搭建

1. 准备一台装有 Docker Compose 的服务器，以及一个已经在跑的 HTTPS 反向代理（Caddy、nginx 等都可以）。
2. 在服务器上建一个项目目录，例如 `/opt/postmarkdocgen`，放入 `compose.yaml` 和 `Caddyfile`，再建 `site/releases/`。
3. 建日志目录，属主设为容器用户 `65532`：

   ```sh
   install -d -m 0750 -o 65532 -g 65532 /var/log/postmarkdocgen
   ```

4. 按下面「发布新版本」放入第一个版本，然后启动容器：

   ```sh
   docker compose run --rm --no-deps web caddy validate --config /etc/caddy/Caddyfile
   docker compose up -d
   curl -fsS http://127.0.0.1:14173/ -o /dev/null && echo OK
   ```

5. 在入口代理加上本站的转发（Caddy 可参考 `edge.caddy`），把域名解析到服务器。
6. 把 `build.mjs` 里的 `site` 改成自己的域名，它会用来生成 `robots.txt`、`sitemap.xml` 和 `CNAME`。`public/index.html` 里的 canonical 和 OG 地址也一起改。

## 发布新版本

1. 在本机项目目录执行 `npm ci`、`npm run build`。上传的是 **`dist/` 里的内容**，不是整个仓库。
2. 在服务器的 `site/releases/` 下**新建**一个版本目录（例如用 Git 短哈希命名），把 `dist/` 的内容传进去。确认目录里直接就有 `index.html`，文件对容器可读。
3. 用符号链接原子切换，不需要重启容器：

   ```sh
   cd /opt/postmarkdocgen/site
   v=新版本目录名
   test -r "releases/$v/index.html" && ln -s "releases/$v" current.next && mv -Tf current.next current
   ```

回滚时把 `v` 换成上一个版本目录，再执行同一条命令。旧版本目录保留着就能随时切回。

## 日志

访问日志和运行日志写在宿主机的 `/var/log/postmarkdocgen/access.json` 和 `runtime.json`，每行一条 JSON。访问日志记录访客 IP（`request.client_ip`）、User-Agent（`ua`）、时间、路径、状态码和耗时，不记查询串和原始请求头。两个日志都只追加、不自动轮转，用 `df -h /var/log` 留意空间。

本站 Caddy 只信任来自 `127.0.0.1` 的 `X-Forwarded-For`。如果在入口前再加 CDN 代理，要在入口配置可信代理，否则日志里记到的是 CDN 的 IP。

## 本机版

不部署也能用：`npm start`（或 `run.bat` / `run.sh`）启动 `server.mjs`，在 `http://127.0.0.1:4173/` 使用，另外提供 `/api/pdf` 等接口。详见根目录 README。
