const W = 360;
const H = 640;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (v, a, b) => clamp((v - a) / (b - a));
const easeOut = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
const easeIn = (k) => k * k * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const backOut = (k, s = 1.5) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
const spring = (sec, stiffness = 170, damping = 20) => {
  if (sec <= 0) return 0;
  const w0 = Math.sqrt(stiffness);
  const z = damping / (2 * w0);
  const wd = w0 * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w0 * sec) * (Math.cos(wd * sec) + ((z * w0) / wd) * Math.sin(wd * sec));
};
const kick = (b, at, sharp = 5) => (b < at ? 0 : Math.exp(-(b - at) * sharp));
const slam = (b, at, from = 2.4, dur = 0.45) => {
  const k = seg(b, at, at + dur);
  return k < 0.6 ? lerp(from, 0.92, easeIn(k / 0.6)) : lerp(0.92, 1, (k - 0.6) / 0.4);
};
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const n2 = (v) => Math.round(v * 100) / 100;

const FONTS = {
  num: { family: "'Avenir Next Condensed','DIN Condensed','Arial Narrow',sans-serif", weight: 800 },
  jp: { family: "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP',sans-serif", weight: 900 },
  ui: { family: "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP',sans-serif", weight: 600 },
  imp: { family: "Impact,'Avenir Next Condensed','Arial Narrow',sans-serif", weight: 400 }
};

const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const measure = (s, size, f = 'jp') => [...String(s)].reduce((sum, ch) => sum + (METRICS[f][ch] ?? 1), 0) * size;

const txt = (s, x, y, size, o = {}) => {
  const f = o.f ?? 'jp';
  const natural = measure(s, size, f);
  const sx = o.w ? o.w / natural : o.max ? Math.min(1, o.max / natural) : 1;
  const width = natural * sx;
  const left = o.anchor === 'middle' ? x - width / 2 : o.anchor === 'end' ? x - width : x;
  const stroke = o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 2}"` : '';
  return `<text transform="translate(${n2(left)} ${n2(y)}) scale(${Math.round(sx * 1000) / 1000} 1)" font-family="${FONTS[f].family}" font-weight="${FONTS[f].weight}" font-size="${size}" fill="${o.fill ?? '#fff'}"${o.italic ? ' font-style="italic"' : ''}${stroke}${o.opacity === undefined ? '' : ` opacity="${n2(o.opacity)}"`}>${escapeXml(s)}</text>`;
};

const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(Math.max(0, w))}" height="${n2(Math.max(0, h))}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(Math.max(0, r))}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const group = (transform, inner, extra = '') => `<g transform="${transform}" ${extra}>${inner}</g>`;
const about = (cx, cy, scale = 1, rot = 0, dx = 0, dy = 0) => `translate(${n2(cx + dx)} ${n2(cy + dy)}) rotate(${n2(rot)}) scale(${Math.round(scale * 1000) / 1000}) translate(${-cx} ${-cy})`;

const dayOfYear = (iso) => Math.round((Date.parse(iso) - Date.parse(`${iso.slice(0, 4)}-01-01`)) / 86400000);
const shortDate = (iso) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
