# 线上站点维护

**地址：** <https://postmarkdocgen.laoshubaby.moe/>。Cloudflare 仅做 DNS：该子域的 A 记录指向 `202.182.104.7`。现有入口 Caddy 管 HTTPS 和证书续期；`edge.caddy` 是它为本站增加的唯一站点块。独立的 `postmarkdocgen` 容器只监听 `127.0.0.1:14173`。

## 更新网页

`npm run build` 或 `pnpm run build` 会将 OSS Logo 制作的 `favicon.ico`、`favicon.png`、`apple-touch-icon.png` 复制到 `dist/` 根目录，并根据 `build.mjs` 的 `site` 自动生成 `robots.txt`、`sitemap.xml` 和 `CNAME`。站点地图只列公开首页，不包含预填链接。`CNAME` 的内容是 `postmarkdocgen.laoshubaby.moe`，用于识别该文件的静态托管平台；DNS 仍由现有配置管理。

静态版按需从 Google `fonts.gstatic.com` 加载 Noto Sans JP 分片用于预览和 PDF，仅导出时缺少可用分片才请求本站的 `form-jp.ttf` 作为备用。保留该文件随 `dist/` 发布；正常首屏不会请求它。字体请求不带表单文字，沿用现有 CSP 即可。

1. 本机项目目录执行 `npm ci`、`npm run build`。上传的是 **`dist/` 的内容**，不上传仓库、依赖或密钥。
2. SSH 登录服务器，在 `/opt/postmarkdocgen/site/releases/` **新建**一个版本目录（可用 Git 短哈希），把 `dist/` 内容传进去。确认里面直接有 `index.html`，目录权限为 `0755`、文件可读。
3. 在服务器执行下面的命令，将 `新版本` 换成实际目录名。切换网页不需要重启容器。回滚时把同一命令里的版本换成上一个即可。

```sh
cd /opt/postmarkdocgen/site
v=新版本
test -r "releases/$v/index.html" && ln -s "releases/$v" current.next && mv -Tf current.next current
curl -fsS https://postmarkdocgen.laoshubaby.moe/ -o /dev/null && echo OK
```

预览、PDF 导出和重开只用静态文件；`/api/pdf` 等是本机 Node 版的接口。线上 Caddy 另外提供一个只读的日本邮政风景印导入路由（仅指定详情和戳图路径）。自选图片链接须为允许跨域读取的 HTTPS 地址；其他图片可以直接选文件或粘贴。

## 日志和容器

```sh
cd /opt/postmarkdocgen
docker compose ps
tail -f /var/log/postmarkdocgen/access.json
tail -f /var/log/postmarkdocgen/runtime.json
```

这是宿主机目录。访问日志为每行一条 JSON：`request.client_ip` 是访客 IP，`ua` 是 User-Agent，另有时间、路径、状态码和耗时。访问日志省略查询串及原始请求头。访问日志和运行日志持续追加，不自动轮转或清理；可用 `df -h /var/log` 查看剩余空间。**保持 Cloudflare 为“仅 DNS”**：如果将来开启代理，须重新配置入口的可信代理，否则记到的是 Cloudflare 的 IP。

## 需要重建时

将本目录的 `compose.yaml`、`Caddyfile` 放在服务器 `/opt/postmarkdocgen/`，确认 `site/current` 指向完整版本。只操作这个 Compose 项目：

```sh
cd /opt/postmarkdocgen
install -d -m 0750 -o 65532 -g 65532 /var/log/postmarkdocgen
docker compose run --rm --no-deps web caddy validate --config /etc/caddy/Caddyfile
docker compose up -d --force-recreate --no-deps web
curl -fsS http://127.0.0.1:14173/ -o /dev/null && echo OK
```

公网入口文件是 `/opt/tabemiru/src/deploy/Caddyfile`，已有本站路由，平时更新无需修改。若重建入口，只追加 `edge.caddy` 的站点块；先 `caddy validate` 再 `caddy reload`（在 `tabemiru-caddy-1` 中执行）。入口按单文件挂载，编辑需保留 inode。撤下本站时只移除本站块并热加载，再删除本站 A 记录。首次接入前的文件备份在 `/opt/postmarkdocgen/edge-before.caddy`，不要用旧备份覆盖以后新增的站点。
