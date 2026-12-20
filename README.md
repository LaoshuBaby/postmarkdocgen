# 電子押印指示書

**在线使用：<https://postmarkdocgen.laoshubaby.moe/>**。在线版在浏览器中预览、生成和重新打开 PDF。运行 `npm ci`、`npm run build` 即可生成静态目录 `dist/`。发布、日志和回滚见[部署说明](deploy/README.md)。

网页预览和 PDF 共用原表版式。名称栏列出七种日戳选项，所选项会画圈。申请首日戳时请填邮票名称。小型印和其他戳的戳名仍可留空，下载 PDF 后手写补充。原件在 `assets/original.pdf`。Node.js 20+，生成 PDF 不需要 Word、Python 或浏览器。

**调整示例邮资：** 邮资调整时，只需修改 [`public/model.mjs`](public/model.mjs) 中的 `MIN_POSTAGE_YEN`（单位：日元）。重新构建并部署后，八方位面板、打印预览和新导出的 PDF 会一起更新。

## 网页

首次打开按浏览器语言偏好顺序匹配日语、英语或中文；所有 `zh` 开头的标记均显示中文，没有匹配时使用日语。右上角按「日本語 / English / 中文」排列，可即时切换；下次打开时优先使用手动选择的语言。命令行帮助也支持 `node cli.mjs --help --lang en`（`ja` / `zh` / `en`）。

右上角 GitHub 图标左侧的「?」面板显示当前版本的完整 Git commit hash；在线静态版使用构建时的提交，本机服务读取当前 Git HEAD，无 Git 信息时显示「未知」。

Windows 双击 `run.bat` 会打开填表网页；如果服务已在运行，会直接复用。首次启动时请保留服务窗口。macOS / Linux 在项目目录执行 `./run.sh`，然后打开 **http://127.0.0.1:4173/**。填写后点 **保存为 PDF**。也可以点 **导入 JSON**，选择 `example.json` 或自己的 UTF-8 JSON 文件。服务仅监听本机，不保存表单数据。换电脑后在项目目录执行一次 `npm ci` 安装锁定版本的依赖。

需要区分多张指示书时，复制戳图，在网页按 **Ctrl+V**（Mac：**⌘V**），左上角会出现戳样识别框。也可勾选「添加戳样识别框」后选图，或只留空框。边长可设 **2–4.5 cm**（默认 3 cm）；网页中未填完整或超出范围时，预览和导出先使用默认 3 cm。图片等比居中、不裁切；仍在读取图片时也可以先导出当前已加载的内容。大框放不下时，原表整体略向下移，仍为单页 A4。按实际尺寸打印请选择 **100% / 实际大小**。

在左栏底部粘贴日本邮政的风景印详情页链接，点击「导入邮局名和戳样」。读取成功后会填入该页的邮局名称、勾选「風景印」，并将页面上的印影放进左上角戳样框。

**邮赖首日戳：** 在「日付印の名称」勾选「初日印（手押し）」或「初日印（押印機）」，在「切手名」填写邮票名称。请按[日本邮政的发行公告](https://www.post.japanpost.jp/enjoy/culture/stamp/archive/)准备票款。例如[《春のグリーティング》公告第 6 页](https://www.post.japanpost.jp/enjoy/culture/stamp/archive/2026/0203_01/info.pdf#page=6)要求随信附上「普通為替」或「定額小為替」。整版销售按所需版数支付全款，不能夹寄现金或用自备邮票求盖。手盖和机盖需分别申请。

## 不开网页直接生成

**重新编辑 PDF：** 将本工具保存的 PDF 拖到网页的「打开 PDF」按钮上，或点击按钮选择文件。修改所需字段再点「保存为 PDF」。不需要原始图片或重新访问导入链接。命令行也可只覆盖一个字段：

```powershell
node cli.mjs --input "之前的指示书.pdf" --phone "03-0000-0001" --output "修正版.pdf"
```

每个新 PDF 都包含 UTF-8 附件 `oshiin-form.json`：`schemaVersion` 标识数据格式，`gitCommit` 是导出时的完整 Git HEAD（没有仓库或 Git 不可用时为 `null`），`form` 和 `editor` 保存表单、嵌入图片以及编辑时的来源信息。打开文件按格式版本读取，不要求两次提交哈希相同。附件随 PDF 一起分享，也包含姓名、电话和未显示的已填数据；旧版、扫描件或经打印丢失附件的 PDF 无法用此功能恢复。

**导入来源：** 成功从风景印详情页或图片链接导入戳样后，PDF 文档属性的「主题 / Subject」会注明 `Imported from: 原始 URL`，附件的 `editor.stampSourceUrl` 同时保存该地址。来源绑定到实际已载入的戳样；修改输入框、导入失败或新图仍在读取时，先导出的 PDF 使用当前图片的来源。新图成功后才一起替换；改用本地图片、粘贴或移除戳样会清除旧来源。隐藏戳样时，来源随隐藏图片保存在文件中，重新打开后仍可恢复。旧 PDF 只有 URL 输入框内容时，不会将其推断为已确认来源。来源 URL 也会随 PDF 分享。

默认文件名为 `押印指示書-{邮局名}-{戳名}.pdf`，首日戳用邮票名称代替戳名。空项及其分隔符会省略；两项都空时为 `押印指示書.pdf`。命令行不指定 `--output` 时，若同名文件已存在会另存为带序号的文件。

在项目目录运行（PowerShell）：

```powershell
node cli.mjs --input example.json --output "示例.pdf"
node cli.mjs --name "山田 太郎" --stampNames "風景印" --impression "記念押印" --instructions "切手の右下に押印してください。" --output "印刷用.pdf"
node cli.mjs --output "空表.pdf"
node cli.mjs --stampImage "戳样.png" --stampSizeCm 4.5 --output "带戳样.pdf"
```

每个字段也都是一个 `--字段名` 参数，可覆盖 `--input` 中的同名字段。多选时重复 `--stampNames`；`--diagram` 既可以是图片 data URL，也可以是本机图片路径，例如 `--diagram "位置図.png"`。输出会覆盖指定的同名文件。

## 字段

| 字段 | 用途 / 可选值 |
|---|---|
| `name` / `phone` | 申请人姓名 / 日间联系电话；电话是字符串，可保留开头的 0 |
| `stampNames` | 数组，可多选：`風景印`、`普通日付印（和文）`、`普通日付印（欧文）`、`小型印`、`手押し`、`押印機`、`その他` |
| `issueName` | 邮票名称（切手名）。选择 `手押し` 或 `押印機` 后，导出 PDF 时必填。例如 `春のグリーティング` |
| `stampName` | 常驻戳名，供小型印及其他戳共用。长名称会自动折行。仍可导入旧的 `smallName`、`otherName`；新字段优先 |
| `postOffice` | 常驻邮局名。风景戳、和文及欧文普通日戳在所选项旁注明邮局；其余情况另列「取扱局」。可省略「郵便局」后缀 |
| `impression` | `記念押印` 或 `引受消印`，留空则不圈选 |
| `scenicUrl` | 日本邮政风景印详情页 URL。网页预填、JSON、`/api/pdf` 和 CLI 均可用。自动读取邮局、戳样、勾选「風景印」，保留姓名、电话和押印种类。另传的非空 `postOffice`、`stampImage` 优先 |
| `showExample` / `examplePosition` | 第 03 节默认显示填写示例。点开「示例盖戳位置」，在邮票周围选择左上角（`top-left`）、正上方（`above`）、右上角（`top-right`）、正左方（`left`）、正右方（`right`）、左下角（`bottom-left`）、正下方（`below`）或右下角（`corner`，默认）。`showExample: false` 隐藏整栏并腾出书写空间 |
| `instructions` | 底部大栏的自由说明；支持换行并自动折行 |
| `diagram` | `data:image/png;base64,…` 或 `data:image/jpeg;base64,…`，最多 3 MiB，PNG 最多 1600 万像素。图片保持比例，置于说明下方；无说明时独占底栏 |
| `stampImage` | 左上角戳样。可传公网 HTTP(S) PNG/JPEG 图片直链、`data:image/png;base64,…` / `data:image/jpeg;base64,…`，或 PNG/JPEG 的纯 Base64。最多 3 MiB，CLI 还接受本地文件路径 |
| `stampSizeCm` | 正方形外框的边长，2 至 4.5 cm。只传边长生成空框，只传图默认 3 cm，两项都不传则不显示 |
| `showCredit` | 默认关闭。展开表单末尾的「PDF 选项」并勾选「在右下角注明所用工具」，或设为 `true`，即可在预览和 PDF 右下角显示「本依頼書は『電子押印指示書作成』を使用して作成しました。」 |

字段太长、超出原版栏位或遇到内置字体缺字时会提示，不会静默截断或挤出第二页。

`scenicUrl` 是**网页链接**（自动读邮局名和图片）；`stampImage` 的 HTTP(S) 链接是**图片本身**。data URL 不访问网络，逗号后面就是图片的 Base64。在 URL 查询或片段中传这些值时请用 `URLSearchParams` 编码，长 Base64 建议放在 JSON 里。

## URL 预填 / HTTP 导出

```
http://127.0.0.1:4173/?stampNames=小型印&postOffice=見本郵便局&stampName=切手展&impression=記念押印
http://127.0.0.1:4173/#scenicUrl=https%3A%2F%2Fwww.post.japanpost.jp%2Fenjoy%2Fculture%2Fstamp%2Ffuke%2Fdetail.php%3Fid%3D12263&impression=記念押印
http://127.0.0.1:4173/api/pdf?stampNames=風景印&stampNames=小型印
```

URL 参数须做 URL 编码（尤其 `+`、`&`、换行及 base64）；也可用 `data=` 传 URL 编码的整个 JSON，对应单字段参数优先。网页另支持 `/#字段=值&…` 或 `/#data=…`：若存在片段，则从片段而非查询串预填。含大图时首选 JSON 文件或 POST，避免 URL 长度限制。姓名和电话建议通过表单或 JSON 输入，以免出现在浏览器历史中。

服务开启后，也可在 PowerShell 直接提交所有字段，响应为 PDF 文件：

```powershell
curl.exe --fail -H "Content-Type: application/json" --data-binary "@example.json" "http://127.0.0.1:4173/api/pdf" -o "结果.pdf"
```

## 许可

本项目的代码和文档按 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）授权。修改后再发布，或改动后搭成网站供他人使用，都须按同一许可证公开完整源码。

内置字体 `assets/form-jp.ttf`（Noto Sans JP）按 [SIL Open Font License 1.1](assets/OFL.txt) 授权，见 [`assets/FONT.md`](assets/FONT.md)。
