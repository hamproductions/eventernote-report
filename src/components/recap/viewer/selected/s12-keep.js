const KEEP = { w: 360, h: 450 };

const tiedText = (tied, counted, ja) => (counted ? (ja ? `同数ほか${tied}件` : `+${tied} tied`) : ja ? `ほか${tied}件` : `+${tied} more`);
const ticketRanking = ({ rows, tied }) => ({ rows: rows.slice(0, 5), tied });

const keepsake = (L, style, surround) => {
  const ja = L === 'ja';
  const option = STYLES[style];
  const moment = FACTS.moments[0];
  const cut = (inset) => `M${inset} ${inset}H${KEEP.w * 0.96 - inset * 0.4}L${KEEP.w - inset} ${KEEP.h * 0.032 + inset * 0.4}V${KEEP.h * 0.968 - inset * 0.4}L${KEEP.w * 0.96 - inset * 0.4} ${KEEP.h - inset}H${inset}z`;
  const foil = [[0, C.cyanLight], [0.25, C.white], [0.5, C.cyan], [0.75, C.page], [1, C.cyanDeep]].map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('');
  const text = (s, x, y, size, o = {}) => txt(s, x, y, size, { f: 'ui', ...o });
  const columns = [
    { title: ja ? '出演イベント数' : 'ARTISTS / EVENTS', plain: ja ? '今年の顔ぶれ' : 'ARTISTS', ...ticketRanking(FACTS.top.artists) },
    { title: ja ? '会場 / 日数' : 'VENUES / DAYS', plain: ja ? '会場' : 'VENUES', ...ticketRanking(FACTS.top.venues) }
  ].filter((column) => column.rows.length);
  let out = `<defs><linearGradient id="foil" gradientUnits="userSpaceOnUse" x1="-52" y1="91" x2="412" y2="359">${foil}</linearGradient></defs>`;
  out += rect(0, 0, KEEP.w, KEEP.h, surround) + path(cut(0), 'url(#foil)') + path(cut(4), C.ink);
  const cx = KEEP.w / 2;
  out += txt(ja ? `Eventernote ${FACTS.year}まとめ` : `Eventernote ${FACTS.year} Recap`, cx, 34, 18, { f: ja ? 'ui' : 'num', fill: C.cyan, anchor: 'middle', max: 316 });
  const metaParts = [FACTS.handle, FACTS.favoritesOnly ? (ja ? 'お気に入りのみ' : 'FAVORITES') : ''].filter(Boolean);
  if (metaParts.length) {
    out += text(metaParts.join(' · '), cx, 55, 13, { fill: C.page, anchor: 'middle', max: 316 });
  }
  out += rect(16, 66, KEEP.w - 32, 1, C.text);
  const wide = columns.length > 1 ? 158 : 328;
  columns.forEach(({ title, plain, rows, tied }, c) => {
    const x = columns.length > 1 ? 16 + c * 170 : 16;
    const counted = rows[0].n > 1;
    out += rect(x, 76, wide, 24, C.cyan) + txt(counted ? title : plain, x + 8, 92.5, 13.5, { f: ja ? 'jp' : 'num', fill: C.ink, max: wide - 16 });
    rows.forEach(({ name, n, rank }, i) => {
      const y = 104 + i * 43;
      const value = counted ? String(n) : '';
      const room = wide - (counted ? 16 : 0) - (value ? measure(value, 15, 'num') + 6 : 0);
      if (counted) out += txt(String(rank), x, y + 23, 15, { f: 'num', fill: C.cyan });
      out += fitted(name, x + (counted ? 16 : 0), y + 3, room, 36, [15, 13.5, 12], { middle: true });
      if (value) out += txt(value, x + wide, y + 23, 15, { f: 'num', fill: C.cyan, anchor: 'end' });
    });
    if (tied) out += text(tiedText(tied, counted, ja), x + wide, 336, 12, { fill: C.page, anchor: 'end', max: wide });
  });
  if (!columns.length) out += fitted(moment.title, 22, 110, 316, 196, [36, 28, 22, 18, 15], {});
  out += rect(4, 348, 352, 98, C.page) + path('M4 348H356', 'none', 'stroke="#666666" stroke-width="1" stroke-dasharray="4 3"');
  out += txt(String(FACTS.events), 26, 396, 46, { f: 'num', fill: C.ink, italic: true });
  const totals = ja ? ['件のイベント', `現場 ${FACTS.dates}日`] : [`${plural(FACTS.events, 'event', 'events')}`, `${FACTS.dates} ${plural(FACTS.dates, 'day', 'days')} out`];
  out += block(totals, 26, 415, 13.4, 16, { fill: C.ink });
  out += rect(174, 362, 1, 70, C.muted);
  const [stat, details] = option
    ? [`${option[L].stat ?? option.value}${option[L].stat || ja ? '' : ' '}${option[L].unit}`, option[L].detail]
    : [dayText(moment.date, L), columns.length ? [moment.title] : []];
  out += txt(stat, 188, 384, Math.min(25, 150 / measure(stat, 1, ja ? 'jp' : 'num')), { f: ja ? 'jp' : 'num', fill: C.ink, italic: true });
  const flow = details.flatMap((line) => wrap(line, 13.4, 150));
  out += flow.length <= 3 ? block(flow, 188, 404, 13.4, 16, { fill: C.ink }) : fitted(details.join(' '), 188, 392, 150, 48, [13.4], { f: 'ui', fill: C.ink });
  out += circle(0, 353.5, 9.7, surround) + circle(KEEP.w, 353.5, 9.7, surround);
  return out;
};

const keepsakeDocument = (L, style) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 ${KEEP.w} ${KEEP.h}">${keepsake(L, style, C.ink)}</svg>`;

SCENES.keep = {
  say: (L, style) => {
    const ja = L === 'ja';
    const line = (x, unit) => `${x.name}${x.n > 1 ? ` ${x.n}${unit}` : ''}`;
    const column = (ranking, unit) => { const { rows, tied } = ticketRanking(ranking); return [...rows.map((x) => line(x, unit)), ...(tied ? [tiedText(tied, rows[0].n > 1, ja)] : [])]; };
    const names = [...column(FACTS.top.artists, ja ? '件' : ' events'), ...column(FACTS.top.venues, ja ? '日' : ' dates')];
    if (!names.length) names.push(FACTS.moments[0].title);
    const fav = FACTS.favoritesOnly ? (ja ? '（お気に入りのみ）' : ' (favorites only)') : '';
    return `${ja ? '記念チケット' : 'Memorial ticket'}${fav}: ${names.join(ja ? '、' : ', ')}. ${ja ? `登録${FACTS.events}件、登録日は${FACTS.dates}日` : `${FACTS.events} ${plural(FACTS.events, 'event', 'events')} logged, ${FACTS.dates} ${plural(FACTS.dates, 'date', 'dates')}`}. ${factSentence(L, style)}`;
  },
  draw: (b, L, { m, style }) => {
    const drop = spring((b - m.items[0]) * TIMELINE.beat, 150, 20);
    const card = group('translate(18 58) scale(0.9)', keepsake(L, style, C.blue));
    return field(C.blue) + rect(0, 467, W, 173, C.ink) + group(about(180, 260, 1, lerp(-9, 0, drop), 0, lerp(-540, 0, drop)), card);
  }
};
