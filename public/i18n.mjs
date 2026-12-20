// Japanese is the default. The original document and the form's data keys/values
// are independent of the language used to describe them.
export const locales = ['ja','zh','en'];
export function initialLocale(saved, preferences) {
  if (locales.includes(saved)) return saved;
  for (const preference of preferences) {
    const tag=(preference??'').trim().toLowerCase();
    if(tag.startsWith('zh')) return 'zh';
    const primary=tag.split(/[-_]/,1)[0];
    if(locales.includes(primary)) return primary;
  }
  return 'ja';
}
const strings = {
  githubHome:['GitHub リポジトリ（新しいタブで開く）','GitHub 仓库（在新标签页打开）','GitHub repository (opens in a new tab)'],
  browserImage:['この画像を読み込めません。HTTPS と外部アクセスに対応した画像を指定するか、端末から選択してください。','未能读取图片。请使用允许跨域读取的 HTTPS 图片链接，或从设备选择图片。','Use an HTTPS image that allows cross-origin access, or select an image from your device.'],
  webPrivacy:['入力・PDFの作成と再編集はブラウザー内で行います。リンクを作るときは個人情報を「?」以降に含めないでください。アクセスログにはIPとブラウザー情報が記録されます。','填写、生成及重开 PDF 都在浏览器内完成。请勿在网址的 ? 查询参数里放个人信息。访问日志记录 IP 和浏览器信息。','Form editing, PDF creation and reopening happen in your browser. Keep personal data out of URL query strings. Access logs record IP and browser information.'],
  openPdf:['PDF を開く','打开 PDF','Open PDF'], pdfAttachmentHint:['保存したPDFには、再編集用の入力データと画像が含まれます。','保存的 PDF 内含可恢复的表单数据和图片。','Saved PDFs include the form data and images for editing.'],
  dropPdf:['ここにPDFをドロップしても開けます。','也可以将 PDF 拖到这里打开。','You can also drop a PDF here to open it.'],
  pickPdf:['PDFを1つだけドロップしてください。','请一次拖入一个 PDF 文件。','Drop one PDF file at a time.'],
  pdfOptions:['PDF のオプション','PDF 选项','PDF options'],
  showCredit:['右下に作成ツール名を表示','在右下角注明所用工具','Show a credit for this tool at the bottom right'],
  pdfOpened:['PDFを読み込みました。作成時のバージョン：{0}','已恢复表单。生成时的版本：{0}','Form restored. Created with version: {0}'], unknownRevision:['不明','未知','unknown'],
  pdfInvalid:['PDFの編集データを読み取れません。','无法读取此 PDF 的表单编辑数据。','Could not read the editable data in this PDF.'],
  pdfMissing:['このPDFには編集データがありません。旧版や印刷し直したPDFは読み込めません。','此 PDF 没有可恢复的表单附件。旧版或重新打印的 PDF 无法直接恢复。','This PDF has no editable form attachment. Older or reprinted PDFs cannot be reopened for editing.'],
  pdfSchema:['この編集データの形式には対応していません。ツールのバージョンをご確認ください。','不支持此附件格式版本，请检查工具版本。','Unsupported form data version. Check your version of the tool.'],
  pdfSize:['PDFは96 MiBまでです。','PDF 文件不能超过 96 MiB。','The PDF must be at most 96 MiB.'],
  localPrivacy:['入力内容の処理とPDFの作成は、お使いの端末内（ブラウザーとローカルサービス）で行います。入力内容やPDFが本ツールの提供者に送信されることはありません。','表单处理和 PDF 生成都在你的设备上完成（浏览器及本机服务）。填写内容和 PDF 不会发送给工具提供者。','Your browser and the local service on your device process the form and generate the PDF. Neither your entries nor the PDF is sent to the tool provider.'],
  externalRequests:['オンライン版は必要なフォントを Google から取得します。入力した文字列をフォントのリクエストに含めることはありません。ロゴや外部ページ・画像は各配信元から取得します。','在线版按需向 Google 请求字体，字体请求不包含填写的原文。Logo、外部网页及图片从相应来源加载。','The web edition loads font files from Google as needed. Font requests do not contain your entered text. The logo and external pages or images are loaded from their hosts.'],
  privacyInUrl:['このURLには氏名または電話番号が含まれています。「#」以降も相手に見えるので、そのまま共有しないでください。','当前网址含有姓名或电话，连同 # 后面的内容也会被接收者看到。请勿直接分享完整链接。','This URL contains a name or phone number. Anyone you share it with can see the full address, including anything after #.'],
  about:['このサイトについて','关于本工具','About this tool'],closePanel:['閉じる','关闭','Close'],contact:['連絡先','联系','Contact'],license:['本ツールのソースコードは AGPL-3.0 ライセンスで公開しています。','本工具的源码按 AGPL-3.0 许可证公开。','The source code of this tool is published under the AGPL-3.0 license.'],
  version:['バージョン（Git commit）','当前版本（Git commit）','Version (Git commit)'],
  usageScope:['日本郵便の様式や印影の利用については、各権利者の条件に従ってください。','使用日本邮政表格或印影时，须遵守相应权利人的条件。','Japan Post forms and postmark images remain subject to their respective rights holders’ terms.'],
  unaffiliated:['本ツールは日本郵便株式会社とは一切関係ありません。風景印などの印影の著作権は日本郵便株式会社に帰属します。','本工具与日本邮政株式会社没有任何关系。风景印等印影的著作权归日本邮政株式会社所有。','This tool is not affiliated with Japan Post Co., Ltd. Copyright in scenic and other postmark designs belongs to Japan Post Co., Ltd.'],
  linkFormat:['URL の形式','链接格式','URL format'],
  imageUrl:['印影の画像 URL','戳样图片链接','Postmark image URL'],loadImageUrl:['URL から読み込む','从链接载入','Load from URL'], imageLink:['公開されている PNG / JPEG の画像 URL を確認してください。','请检查是否为公网可访问的 PNG / JPEG 图片直链。','Check that the URL points to a publicly accessible PNG or JPEG.'],
  japanPostTitle:['日本郵便の公式サイト','日本邮政官网','Japan Post website'],
  scenicList:['風景印一覧','风景戳一览','Scenic postmarks'],
  pictorialList:['小型印一覧','小型印一览','Special pictorial postmarks'],
  stampIssues:['切手発行一覧','纪念邮票发行信息','Commemorative stamp issues'],
  scenicImport:['日本郵便の風景印を取り込む','从日本邮政导入风景戳','Import a Japan Post scenic postmark'],
  scenicLink:['風景印の詳細ページ URL','风景印详情页链接','Scenic postmark page URL'], scenicButton:['郵便局名と印影を取り込む','导入邮局名和戳样','Import office and postmark image'],
  scenicLoading:['日本郵便から読み込み中…','正在从日本邮政读取…','Reading from Japan Post…'], scenicDone:['{0}の風景印を取り込みました。','已导入{0}的风景戳。','Imported the scenic postmark for {0}.'],
  scenicUrl:['日本郵便の風景印の詳細ページ URL を入力してください。','请输入日本邮政的风景印详情页链接。','Enter a Japan Post scenic postmark detail URL.'],
  scenicMarkup:['ページに郵便局名または印影が見つかりません。','在页面中找不到邮局名或风景戳图片。','The page does not contain an identifiable office and postmark image.'],
  scenicRead:['ページまたは画像を取得できませんでした。','未能读取详情页或戳样图片。','Could not retrieve the detail page or its image.'],
  title:['電子押印指示書作成','电子求戳指示书生成器','Postmark Instruction Form Generator'],
  language:['言語','语言','Language'], form:['指示書の記入','填写指示书','Fill in the form'],
  intro:['すべて任意です。プレビューで実際の配置を確認できます。','所有项目均可留空，可在预览中查看实际版式。','All fields are optional. The preview shows where each entry will appear.'],
  sample:['左上の印影見本','左上角戳样','Postmark sample (top left)'], enable:['印影見本の枠を追加','添加戳样识别框','Add a sample frame'],
  size:['枠の一辺（cm）','正方形边长（cm）','Frame side length (cm)'], image:['印影の画像','戳样图片','Postmark image'],
  fit:['縦横比を保って中央に配置','等比缩放，居中显示','Centered without cropping'], choose:['画像を選択','选择图片','Choose image'],
  paste:['クリップボードから貼り付け','从剪贴板粘贴','Paste from clipboard'], remove:['画像を取り除く','移除图片','Remove image'],
  pasteHint:['コピーした画像は Ctrl+V（Mac：⌘V）でも貼り付けられます。','复制图片后可按 Ctrl+V（Mac：⌘V）粘贴。','Paste a copied image with Ctrl+V (⌘V on Mac).'],
  applicant:['01 · 申込者','01 · 申请人','01 · Applicant'], name:['お申込者氏名','申请人姓名','Applicant name'], phone:['日中連絡可能な電話番号','日间联系电话','Daytime phone number'],
  postmark:['02 · 日付印','02 · 日戳','02 · Postmark'], names:['日付印の名称','日戳名称','Postmark type'], multi:['複数選択可。選んだ項目に丸が付きます。','可多选，选中项会画圈。','Select one or more to circle on the form.'],
  '風景印':['風景印','风景戳','Scenic postmark'], '小型印':['小型印','小型纪念戳','Special pictorial postmark'],
  '手押し':['初日印（手押し）','首日戳（手盖）','First-day postmark (hand)'], '押印機':['初日印（押印機）','首日戳（机盖）','First-day postmark (machine)'],
  issueName:['切手名','邮票名称','Stamp issue name'], required:['必須','必填','Required'],
  issueRequired:['初日印を申し込む切手の名称を入力してください。','请填写申请首日戳的邮票名称。','Enter the stamp issue name for the first-day postmark.'],
  firstDayHint:[
    '初日印の郵頼には切手代分の普通為替または定額小為替を同封してください（シート売りは必要シート数分）。現金・発行済み切手は使えません。',
    '邮赖首日戳请随信附上票款等额的「普通為替」或「定額小為替」，整版销售按所需版数计。勿夹现金，不接受自备邮票求盖。',
    'For first-day postmarks by mail, enclose a postal money order (普通為替 or 定額小為替) for the stamps. For sheet-only issues, pay for all sheets needed. Do not send cash. Previously issued stamps cannot be postmarked.'
  ],
  postOffice:['郵便局名','邮局名称','Post office name'], officeHint:['「郵便局」は省略できます','可省略「郵便局」后缀','The suffix 郵便局 is optional'],
  stampName:['印名','戳名','Postmark name'], stampNameHint:['小型印・その他用（任意）','小型纪念戳及其他戳选填','Optional for special pictorial and other postmarks'],
  '普通日付印（和文）':['普通日付印（和文）','普通日戳（和文）','Standard date stamp (Japanese)'],
  '普通日付印（欧文）':['普通日付印（欧文）','普通日戳（欧文）','Standard date stamp (Roman letters)'], 'その他':['その他','其他','Other'],
  parentheses:['括弧内の名称','括号内名称','Name in parentheses'], impression:['押印の種類','盖戳方式','Purpose'], blank:['— 空欄 —','— 留空 —','— Leave blank —'],
  '記念押印':['記念押印','纪念盖戳','Commemorative postmark'], '引受消印':['引受消印','收寄销戳','Cancellation for mailing'],
  clearKind:['選択を解除','清除选择','Clear selection'],
  showExample:['記入例を表示','显示填写示例','Show example'], examplePosition:['記入例の押印位置','示例盖戳位置','Postmark position in example'],
  'top-left':['左上の角','左上角','Top left'],above:['真上','正上方','Above'],'top-right':['右上の角','右上角','Top right'],
  left:['左横','正左方','Left'],right:['右横','正右方','Right'],
  'bottom-left':['左下の角','左下角','Bottom left'],below:['真下','正下方','Below'],corner:['右下の角','右下角','Bottom right'],
  placement:['03 · 押印位置・指示','03 · 盖戳位置及说明','03 · Placement and instructions'], instructions:['郵便局への指示','给邮局的说明','Instructions for the post office'],
  placeholder:['例：切手の右下に押印してください。改行できます。','例如：请在邮票右下角盖戳。可换行。','Example: Please stamp the bottom-right corner of the postage stamp. Line breaks are allowed.'],
  diagram:['押印位置の図','位置示意图','Placement diagram'], diagramHint:['PNG / JPEG、3 MiB まで','PNG / JPEG，最多 3 MiB','PNG / JPEG, up to 3 MiB'],
  removeDiagram:['位置図を取り除く','移除位置图','Remove diagram'], save:['PDF を保存','保存为 PDF','Save PDF'], import:['JSON を読み込む','导入 JSON','Import JSON'],
  preview:['印刷プレビュー','打印预览','Print preview'], page:['A4 / 1 ページ','A4 / 1 页','A4 / 1 page'], previewAria:['記入済み押印指示書の印刷プレビュー','已填写指示书的打印预览','Print preview of the completed postmark instruction form'],
  reading:['印影を読み込み中…','正在读取戳样…','Loading postmark image…'], added:['印影を追加しました。','已添加戳样。','Postmark image added.'],
  saving:['PDF を作成中…','正在生成 PDF…','Creating PDF…'], saved:['PDF のダウンロードを開始しました。','已开始下载 PDF。','PDF download started.'],
  previewFailed:['プレビューを更新できません：{0}','预览未更新：{0}','Could not update preview: {0}'], importFailed:['読み込みに失敗しました：{0}','导入失败：{0}','Import failed: {0}'],
  queryFailed:['URL パラメーターを読み込めません：{0}','参数导入失败：{0}','Could not import URL parameters: {0}'], pdfFailed:['PDF を作成できません：{0}','未能生成 PDF：{0}','Could not create PDF: {0}'],
  pickStamp:['PNG、JPEG、WebP の画像を選択するかコピーしてください。','请选择或复制 PNG、JPEG 或 WebP 图片。','Select or copy a PNG, JPEG or WebP image.'],
  pickDiagram:['PNG または JPEG を選んでください。','请选择 PNG 或 JPEG。','Choose a PNG or JPEG image.'], readImage:['画像を読み込めません。','无法读取图片。','Could not read the image.'],
  pasteKeys:['このページで Ctrl+V（Mac：⌘V）を押してください。','请在此页按 Ctrl+V（Mac：⌘V）粘贴。','Press Ctrl+V (⌘V on Mac) to paste here.'],
  clipboardEmpty:['画像またはスクリーンショットを先にコピーしてください。','剪贴板中没有图片，请先复制图片或截图。','Copy an image or screenshot to the clipboard first.'],
  jsonSize:['JSON ファイルが大きすぎます。','JSON 文件过大。','The JSON file is too large.'], badJson:['JSON の構文を確認してください。','请检查 JSON 语法。','Check the JSON syntax.'],
  object:['フォームのデータは JSON オブジェクトで指定してください。','表单数据必须是 JSON 对象。','Form data must be a JSON object.'],
  unknown:['不明な項目：{0}','未知字段：{0}','Unknown field: {0}'], enum:['{0} の選択肢：{1}','{0} 可选：{1}','Valid values for {0}: {1}'],
  sizeRange:['枠の一辺は 2～4.5 cm で指定してください。','戳样框边长必须在 2 至 4.5 cm 之间。','Frame side length must be between 2 and 4.5 cm.'],
  string:['{0} は文字列で指定してください。','{0} 必须是字符串。','{0} must be a string.'], imageSize:['画像は 1 枚につき 3 MiB までです。','每张图片不能超过 3 MiB。','Each image must be at most 3 MiB.'],
  dataUrl:['{0} には PNG または JPEG の base64 データ URL を指定してください。','{0} 需要 PNG 或 JPEG 的 base64 data URL。','{0} requires a base64 PNG or JPEG data URL.'],
  oneLine:['{0} は 1 行で入力してください。','{0} 只能填一行。','{0} must be a single line.'], control:['{0} に印刷できない制御文字があります。','{0} 含有不可打印的控制字符。','{0} contains a non-printable control character.'],
  length:['{0} が長すぎます。','{0} 内容过长。','{0} is too long.'], glyph:['「{0}」は印刷用フォントにありません。別の文字か画像をお使いください。','表单字体没有「{0}」字形，请换字或用图片。','The form font has no glyph for “{0}”. Use another character or an image.'],
  corrupt:['{0} ファイルが破損しているか、形式が違います。','{0} 文件损坏或格式不符。','Invalid or damaged {0} file.'], pixels:['PNG の画素数は 1～1600 万にしてください。','PNG 像素数需在 1 至 1600 万之间。','PNG images must contain 1 to 16 million pixels.'],
  width:['「{0}」が欄に収まりません。短くしてください。','“{0}”超出栏宽，请缩短。','“{0}” does not fit in the field. Shorten the entry.'],
  overflow:['指示が欄に収まりません。文章または空行を減らしてください。','押印说明放不下，请缩短文字或减少空行。','The instructions do not fit. Shorten the text or remove blank lines.'],
  decode:['画像を PNG または JPEG として保存し直してください。','图片解析失败，请重新保存为 PNG 或 JPEG。','Could not decode the image. Save it again as PNG or JPEG.'],
  offline:['サーバーに接続できません。','无法连接到服务。','Could not reach the server.'], unexpected:['処理できませんでした。','操作未能完成。','The operation could not be completed.'],
  local:['localhost からのみ利用できます。','仅限 localhost。','Localhost only.'], origin:['同一サイトからのリクエストのみ受け付けます。','仅接受本站请求。','Only same-origin requests are accepted.'],
  contentType:['application/json を指定してください。','需要 application/json。','Content-Type must be application/json.'], large:['データが大きすぎます。','表单过大。','Form data is too large.'],
  notFound:['見つかりません。','未找到。','Not found.'], method:['このメソッドは使用できません。','不支持此方法。','Method not allowed.'],
  cliFields:['個別に指定できる項目：','可单独指定的字段：','Field overrides:'], cliUsage:['--stampNames は複数回指定できます。--diagram と --stampImage は PNG/JPEG のパスまたはデータ URL に対応します。','--stampNames 可重复；--diagram 和 --stampImage 可传 PNG/JPEG 路径或 data URL。','Repeat --stampNames for multiple values. --diagram and --stampImage accept PNG/JPEG paths or data URLs.']
};
export const msg = (key,...args) => ({key,args});
export function text(lang, notice) {
  if (!notice) return '';
  const {key,args=[]} = typeof notice==='string' ? {key:notice} : notice;
  const row = Object.hasOwn(strings,key) ? strings[key] : strings.unexpected;
  return row[Math.max(0,locales.indexOf(lang))].replace(/\{(\d+)\}/g,(_,i)=>typeof args[i]==='object' ? text(lang,args[i]) : String(args[i]??''));
}
export function issue(key,...args) {
  const notice=msg(key,...args); return Object.assign(new Error(text('ja',notice)),{notice});
}
export const problem = e => e?.notice ?? msg(e instanceof SyntaxError ? 'badJson' : 'unexpected');
