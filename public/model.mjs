export const stamps = ['風景印', '小型印', '普通日付印（和文）', 'その他'];
export const kinds = ['記念押印', '引受消印'];
export const keys = ['name', 'phone', 'stampNames', 'smallName', 'otherName', 'impression', 'instructions', 'diagram', 'stampImage', 'stampSizeCm'];
export const diagramLimit = 3 * 1024 * 1024;
export const bodyLimit = 8 * 1024 * 1024 + 64 * 1024;

export function normalize(source = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw Error('表单数据必须是 JSON 对象。');
  for (const key of Object.keys(source)) if (!keys.includes(key)) throw Error(`未知字段：${key}`);
  const form = {};
  for (const key of keys) {
    let v = source[key] ?? '';
    if (key === 'stampNames') {
      v = Array.isArray(v) ? v : [v];
      if (v.some(x => x !== '' && !stamps.includes(x))) throw Error(`stampNames 可选：${stamps.join('、')}`);
      form[key] = stamps.filter(x => v.includes(x));
      continue;
    }
    if (key === 'stampSizeCm') {
      if (v === '') { form[key] = form.stampImage ? 3 : ''; continue; }
      if (!['number','string'].includes(typeof v) || !Number.isFinite(Number(v)) || Number(v)<2 || Number(v)>4.5) throw Error('戳样框边长必须在 2 至 4.5 cm 之间。');
      form[key] = Number(v); continue;
    }
    if (typeof v !== 'string') throw Error(`${key} 必须是字符串。`);
    if (key === 'diagram' || key === 'stampImage') {
      if (v.length > Math.ceil(diagramLimit / 3) * 4 + 32) throw Error('每张图片不能超过 3 MiB。');
      if (v && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)) throw Error(`${key} 需要 PNG 或 JPEG 的 base64 data URL。`);
    } else {
      v = v.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').normalize('NFC');
      if (key !== 'instructions' && v.includes('\n')) throw Error(`${key} 只能填一行。`);
      if (/[\u0000-\u0009\u000b-\u001f\u007f]/.test(v)) throw Error(`${key} 含有不可打印的控制字符。`);
      if (v.length > (key === 'instructions' ? 5000 : 256)) throw Error(`${key} 内容过长。`);
    }
    if (key === 'impression' && v && !kinds.includes(v)) throw Error(`impression 可选：${kinds.join('、')}`);
    form[key] = v;
  }
  return form;
}

export function fromQuery(params) {
  const obj = params.has('data') ? normalize(JSON.parse(params.get('data'))) : {};
  for (const key of new Set(params.keys())) {
    if (key === 'data') continue;
    if (!keys.includes(key)) throw Error(`未知参数：${key}`);
    obj[key] = key === 'stampNames' ? params.getAll(key) : params.get(key);
  }
  return normalize(obj);
}
