const C = { ink: '#1B1B1B', text: '#333333', muted: '#666666', blue: '#007AFF', cyan: '#49AFCD', cyanLight: '#5BC0DE', cyanDeep: '#2F96B4', page: '#EFEFF4', white: '#FFFFFF' };

const faceOf = (s) => (/^[\x20-\x7e]*$/.test(s) ? 'num' : 'jp');

const flat = (s, x, y, size, o = {}) => txt(s, x, y, size, { anchor: 'middle', f: faceOf(s), ...o });

const impact = (b, at) => {
  if (b < at) return 0;
  const k = seg(b, at, at + 0.4);
  return k < 0.5 ? lerp(1.12, 0.97, easeOut(k * 2)) : lerp(0.97, 1, easeInOut(k * 2 - 1));
};

const stamp = (b, at, cx, cy, inner) => (b < at ? '' : group(about(cx, cy, impact(b, at)), inner));

const arrive = (b, at, span = 0.5) => easeOut(seg(b, at, at + span));

const tally = (b, value, from, land) => String(b >= land ? value : Math.round(value * easeInOut(seg(b, from, land))));

const count = (b, value, cx, y, size, o) => {
  if (b < o.from) return '';
  const shown = tally(b, value, o.from, o.land);
  const face = flat(shown, cx, y, size, { fill: o.fill ?? C.white, max: o.max });
  return b >= o.land ? stamp(b, o.land, cx, y - size * 0.36, face) : face;
};

const doors = (closed) => {
  if (closed <= 0) return '';
  const reach = 181 * closed;
  const door = rect(0, 0, reach, H, C.text) + rect(reach - 8, 0, 8, H, C.cyan) + rect(reach - 2, 0, 2, H, C.ink);
  return door + group(`translate(${W} 0) scale(-1 1)`, door);
};

const blackout = (b, m) => {
  if (m.shut === undefined || b < m.shut) return '';
  const dark = m.shut + 0.35;
  if (b < dark) return doors(easeIn(seg(b, m.shut, dark)));
  if (b >= m.land) return doors(1 - easeOut(seg(b, m.land, m.land + 0.4)));
  let out = rect(0, 0, W, H, C.ink);
  const line = seg(b, dark, dark + 0.25);
  if (line < 1) out += rect(180 - 180 * (1 - easeIn(line)), 319, 360 * (1 - easeIn(line)), 3, C.white);
  m.kuin.forEach((at, i) => {
    if (b < at || b >= (m.kuin[i + 1] ?? m.land)) return;
    const w = [6, 26, 72][i];
    const h = [150, 330, 560][i];
    const beam = rect(180 - w / 2 - 8, 344 - h / 2, w + 16, h, C.blue) + rect(180 - w / 2, 344 - h / 2, w, h, C.cyan) + rect(180 - w / 6, 344 - h / 2, w / 3, h, C.white);
    out += stamp(b, at, 180, 344, beam);
  });
  return out;
};

const chrome = (index, progress, locale, muted) => {
  const width = (W - 20 - 3 * (PAGES.length - 1)) / PAGES.length;
  let out = rect(0, 0, W, 48, C.ink);
  for (let i = 0; i < PAGES.length; i++) {
    const x = 10 + i * (width + 3);
    out += rect(x, 8, width, 4, C.white, 'opacity="0.3"') + rect(x, 8, width * (i < index ? 1 : i === index ? progress : 0), 4, C.white);
  }
  out += txt(`${FACTS.handle} ${FACTS.year}`.trim(), 12, 34, 12, { f: 'ui', max: FACTS.favoritesOnly ? 148 : 240 });
  if (FACTS.favoritesOnly) {
    const badge = locale === 'ja' ? 'お気に入り' : 'FAVORITES';
    out += rect(166, 20, 86, 18, C.cyan) + txt(badge, 209, 33, 11, { f: 'ui', fill: C.ink, anchor: 'middle', max: 80 });
  }
  out += txt(locale === 'ja' ? 'EN' : '日本語', 288, 34, 12, { f: 'ui', anchor: 'middle' });
  out += group('translate(320 20)', path('M0 6h4l6-5v16l-6-5H0z', C.white) + (muted
    ? path('M14 5l8 8M22 5l-8 8', 'none', `stroke="${C.white}" stroke-width="2.2"`)
    : path('M14 4q5 5 0 10M18 1q9 8 0 16', 'none', `stroke="${C.white}" stroke-width="2.2"`)));
  return out;
};

const dayText = (iso, L) => (L === 'ja' ? `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日` : `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`);
const spanText = (dates, L) => {
  const [a, z] = [dates[0], dates.at(-1)];
  if (a === z) return dayText(a, L);
  if (a.slice(0, 7) !== z.slice(0, 7)) return L === 'ja' ? `${dayText(a, L)}〜${dayText(z, L)}` : `${dayText(a, L)} – ${dayText(z, L)}`;
  return L === 'ja' ? `${dayText(a, L)}〜${Number(z.slice(8))}日` : `${dayText(a, L)}–${Number(z.slice(8))}`;
};
const weekday = (iso, L) => new Intl.DateTimeFormat(L, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const plural = (n, one, many) => (n === 1 ? one : many);
const monthName = (month, locale) => (locale === 'ja' ? `${month}月` : MONTHS[month - 1]);
const field = (color) => rect(0, 0, W, H, color);
const slide = (k, dx, dy, inner) => (k <= 0 ? '' : group(`translate(${n2((1 - k) * dx)} ${n2((1 - k) * dy)})`, inner));
const fade = (k, inner) => (k <= 0 ? '' : k >= 1 ? inner : `<g opacity="${Math.round(clamp(k, 0, 1) * 1000) / 1000}">${inner}</g>`);
const squash = (sx, sy, inner, cx = 180, cy = 320) => group(`translate(${cx} ${cy}) scale(${Math.round(Math.max(0.006, sx) * 1000) / 1000} ${Math.round(Math.max(0.006, sy) * 1000) / 1000}) translate(${-cx} ${-cy})`, inner);
const SCENES = {};

const MORE_UNITS = { events: ['件のイベント', 'events', 'event'], dates: ['日', 'days', 'day'], listings: ['会場', 'venues', 'venue'], performers: ['組', 'performers', 'performer'], places: ['か所', 'places', 'place'] };
const moreText = (n, unit, L) => (n ? (L === 'ja' ? `ほか${n}${MORE_UNITS[unit][0]}` : `+${n} more ${MORE_UNITS[unit][n === 1 ? 2 : 1]}`) : '');
const spokenMore = (n, unit, L) => (n ? `${L === 'ja' ? '。' : '. '}${moreText(n, unit, L)}` : '');
