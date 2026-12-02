const KEEP = { w: 360, h: 450 };

const tiedText = (tied, counted, ja) => (counted ? (ja ? `同数ほか${tied}件` : `+${tied} tied`) : ja ? `ほか${tied}件` : `+${tied} more`);
const ticketRanking = ({ rows, tied }) => ({ rows: rows.slice(0, 5), tied });

const rateRanking = (attendance) => {
  const sorted = [...(attendance?.rows ?? [])]
    .filter((r) => r.total > 0)
    .sort((a, b) => b.attended * a.total - a.attended * b.total || b.attended - a.attended || a.name.localeCompare(b.name));
  const top = sorted.slice(0, 5).map((r) => ({
    name: r.name,
    n: r.rate,
    label: `${r.rate}% (${r.attended}/${r.total})`,
    rank: 1 + sorted.filter((y) => y.attended * r.total > r.attended * y.total).length
  }));
  const tied = sorted.length > 5 ? sorted.slice(5).filter((x) => x.attended * sorted[4].total === sorted[4].attended * x.total).length : 0;
  return { rows: top, tied, partial: attendance?.failed > 0 ? { loaded: attendance.loaded, total: attendance.total } : null };
};

let ticketPrefectureCache;
const ticketPrefectureData = () => {
  if (ticketPrefectureCache?.places === FACTS.places) return ticketPrefectureCache.data;
  const byName = new Map((FACTS.places?.prefectures ?? []).map((place) => [place.name, []]));
  const events = [];
  for (const row of GEO_ROWS) {
    const prefecture = locate(LOG.places?.[row.venueId])?.prefecture;
    const rows = byName.get(prefecture);
    if (rows) { rows.push(row); events.push(row); }
  }
  const data = {
    rows: (FACTS.places?.prefectures ?? []).map((place) => ({ name: place.name, n: place.dates, ids: recordIds(byName.get(place.name)) })),
    events
  };
  ticketPrefectureCache = { places: FACTS.places, data };
  return data;
};

const ticketColumnRanking = (metric = 'venues') => {
  const all = metric === 'prefectures' && FACTS.places ? ticketPrefectureData().rows : FACTS.top.venues.all;
  return {
    rows: all.slice(0, 5).map((row) => ({ ...row, rank: 1 + all.filter((other) => other.n > row.n).length })),
    tied: all.length > 5 ? all.slice(5).filter((row) => row.n === all[4].n).length : 0
  };
};

let ticketTotalMetricCache;
const ticketTotalMetrics = () => {
  if (ticketTotalMetricCache?.places === FACTS.places) return ticketTotalMetricCache.metrics;
  const venues = GEO_ROWS.filter((row) => row.venueId);
  const artists = GEO_ROWS.filter((row) => row.actors.length);
  const prefectures = FACTS.places?.prefectures ?? [];
  const prefectureRows = ticketPrefectureData().events;
  const metrics = {
    events: { value: FACTS.events, title: { ja: 'イベント件数', en: 'Events' }, unit: { ja: '件', en: plural(FACTS.events, 'event', 'events') }, ids: recordIds(GEO_ROWS) },
    dates: { value: FACTS.dates, title: { ja: '参加日数', en: 'Participation dates' }, unit: { ja: '日', en: plural(FACTS.dates, 'day', 'days') }, ids: recordIds(GEO_ROWS) }
  };
  if (FACTS.top.venues.all.length) metrics.venues = { value: FACTS.top.venues.all.length, title: { ja: '会場数', en: 'Unique venues' }, unit: { ja: '会場', en: 'venues' }, ids: recordIds(venues) };
  if (FACTS.top.artists.all.length) metrics.artists = { value: FACTS.top.artists.all.length, title: { ja: '出演者数', en: 'Unique artists' }, unit: { ja: '出演者', en: 'artists' }, ids: recordIds(artists) };
  if (prefectures.length) metrics.prefectures = { value: prefectures.length, title: { ja: '確認済み都道府県', en: 'Verified prefectures' }, unit: { ja: '都道府県', en: 'prefectures' }, ids: recordIds(prefectureRows) };
  ticketTotalMetricCache = { places: FACTS.places, metrics };
  return metrics;
};

const ticketColumns = (L, artistMetric, attendance, columnMetric) => {
  const ja = L === 'ja';
  const useRate = artistMetric === 'rate' && attendance?.rows?.length > 0;
  const artistCol = useRate
    ? { title: ja ? (FACTS.favorites.length ? '推し参戦率' : '参戦率') : (FACTS.favorites.length ? 'FAVORITES / RATE' : 'ARTISTS / RATE'), plain: ja ? '参戦率' : 'ATTENDANCE RATE', isRate: true, ...rateRanking(attendance) }
    : { title: ja ? (FACTS.favorites.length ? '推し / イベント数' : '出演イベント数') : (FACTS.favorites.length ? 'FAVORITES / EVENTS' : 'ARTISTS / EVENTS'), plain: ja ? '出演者' : 'ARTISTS', isRate: false, ...ticketRanking(FACTS.favorites.length ? FACTS.top.favArtists : FACTS.top.artists) };
  const prefectures = columnMetric === 'prefectures';
  const columnRanking = ticketColumnRanking(columnMetric);
  const column = {
    title: prefectures ? (ja ? '都道府県 / 日数' : 'PREFECTURES / DAYS') : (ja ? '会場 / 日数' : 'VENUES / DAYS'),
    plain: prefectures ? (ja ? '都道府県' : 'PREFECTURES') : (ja ? '会場' : 'VENUES'),
    isRate: false,
    alwaysCount: true,
    isTicketMetric: true,
    ...columnRanking
  };
  return [{ ...artistCol, isArtist: true }, column].filter((item) => item.rows.length);
};

const keepsake = (L, style, surround, artistMetric = 'count', attendance = null, height = KEEP.h, columnMetric = 'venues', totalMetric = 'events') => {
  const ja = L === 'ja';
  const extra = height - KEEP.h;
  const rowHeight = 43 + extra / 5;
  const option = STYLES[style];
  const moment = FACTS.moments[0];
  const cut = (inset) => `M${inset} ${inset}H${KEEP.w * 0.96 - inset * 0.4}L${KEEP.w - inset} ${height * 0.032 + inset * 0.4}V${height * 0.968 - inset * 0.4}L${KEEP.w * 0.96 - inset * 0.4} ${height - inset}H${inset}z`;
  const foil = [[0, C.cyanLight], [0.25, C.white], [0.5, C.cyan], [0.75, C.page], [1, C.cyanDeep]].map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('');
  const text = (s, x, y, size, o = {}) => txt(s, x, y, size, { f: 'ui', ...o });
  const columns = ticketColumns(L, artistMetric, attendance, columnMetric);
  let out = `<defs><linearGradient id="foil" gradientUnits="userSpaceOnUse" x1="-52" y1="91" x2="412" y2="359">${foil}</linearGradient><clipPath id="ticket-inner"><path d="${cut(4)}"/></clipPath></defs>`;
  out += rect(0, 0, KEEP.w, height, surround) + path(cut(0), 'url(#foil)') + path(cut(4), C.ink);
  const cx = KEEP.w / 2;
  out += txt(`イベノまとめ ${FACTS.year}`, cx, 34, 18, { f: 'ui', fill: C.cyan, anchor: 'middle', max: 316 });
  if (FACTS.handle) {
    out += text(FACTS.handle, cx, 55, 13, { fill: C.page, anchor: 'middle', max: 316 });
  }
  out += rect(16, 66, KEEP.w - 32, 1, C.text);
  const wide = columns.length > 1 ? 158 : 328;
  columns.forEach(({ title, plain, rows, tied, isRate, partial, isArtist, alwaysCount, isTicketMetric }, c) => {
    const x = columns.length > 1 ? 16 + c * 170 : 16;
    const counted = isRate || alwaysCount || rows[0].n > 1;
    out += rect(x, 76, wide, 24, C.cyan, isArtist ? 'data-artist-header="true"' : isTicketMetric ? 'data-ticket-metric-header="true"' : '') + txt(counted ? title : plain, x + 8, 92.5, 13.5, { f: ja ? 'jp' : 'num', fill: C.ink, max: wide - 48 });
    rows.forEach(({ name, n, rank, label }, i) => {
      const y = 104 + i * rowHeight;
      const value = isRate ? label : (counted ? String(n) : '');
      const valSize = isRate ? 12 : 15;
      const room = wide - (counted ? 16 : 0) - (value ? measure(value, valSize, 'num') + 6 : 0);
      const nameX = x + (counted ? 16 : 0);
      const nameWidth = Math.max(48, room);
      const nameHeight = rowHeight - 4;
      const sizes = [rowHeight > 60 ? 17 : 15, 15, 13.5, 12];
      const widthScale = [1, .95, .9, .85, .8].find(scale => wrap(name, 12, nameWidth / scale, 'jp').length * 12 * 1.05 <= nameHeight) ?? .8;
      const nameFit = fit(name, nameWidth / widthScale, nameHeight, sizes, 'jp', 1.05);
      const nameTop = y + 1 + Math.max(0, (nameHeight - nameFit.lines.length * nameFit.step) / 2) + nameFit.size * .9;
      const nameCenter = inkBlockCenter(nameFit.lines, nameFit.size, nameFit.step, 'jp');
      const rankBaseline = nameTop + nameCenter + inkBaselineOffset(String(rank), 15, 'num');
      if (counted) out += txt(String(rank), x, rankBaseline, 15, { f: 'num', fill: C.cyan });
      out += group(`translate(${nameX} 0) scale(${widthScale} 1)`, block(nameFit.lines, 0, nameTop, nameFit.size, nameFit.step, { f: 'jp' }));
      const valueBaseline = nameTop + nameCenter + inkBaselineOffset(value, valSize, 'num');
      if (value) out += txt(value, x + wide, valueBaseline, valSize, { f: 'num', fill: C.cyan, anchor: 'end' });
    });
    const note = partial ? (ja ? `${partial.loaded}/${partial.total}組集計` : `${partial.loaded}/${partial.total} checked`) : '';
    if (note) out += text(note, x + wide, 336 + extra, 12, { fill: C.page, anchor: 'end', max: wide });
  });
  if (!columns.length) out += fitted(moment.title, 22, 110, 316, 196, [36, 28, 22, 18, 15], {});
  out += `<g clip-path="url(#ticket-inner)">${rect(4, 348 + extra, 352, 98, C.page)}</g>` + path(`M4 ${348 + extra}H356`, 'none', 'stroke="#666666" stroke-width="1" stroke-dasharray="4 3"');
  const totals = ticketTotalMetrics();
  const total = totals[totalMetric] ?? totals.events;
  out += rect(8, 350 + extra, 158, 94, 'transparent', 'data-total-metric-box="true" pointer-events="none"');
  out += txt(String(total.value), 26, 396 + extra, 46, { f: 'num', fill: C.ink, italic: true });
  const totalLines = totalMetric === 'events'
    ? ja ? ['件のイベント', `参加 ${FACTS.dates}日`] : [plural(FACTS.events, 'event', 'events'), `${FACTS.dates} ${plural(FACTS.dates, 'day', 'days')}`]
    : [total.title[L], ja ? `イベント ${FACTS.events}件` : `${FACTS.events} ${plural(FACTS.events, 'event', 'events')}`];
  out += block(totalLines, 26, 415 + extra, 13.4, 16, { fill: C.ink });
  out += rect(174, 362 + extra, 1, 70, C.muted);
  const [stat, details] = option
    ? [`${option[L].stat ?? option.value}${option[L].stat || ja ? '' : ' '}${option[L].unit}`, option[L].detail]
    : [dayText(moment.date, L), columns.length ? [moment.title] : []];
  out += rect(184, 354 + extra, 158, 88, 'transparent', 'data-stat-box="true"');
  out += txt(stat, 188, 384 + extra, Math.min(25, 130 / measure(stat, 1, ja ? 'jp' : 'num')), { f: ja ? 'jp' : 'num', fill: C.ink, italic: true });
  const flow = details.flatMap((line) => wrap(line, 13.4, 150));
  out += flow.length <= 3 ? block(flow, 188, 404 + extra, 13.4, 16, { fill: C.ink }) : fitted(details.join(' '), 188, 392 + extra, 150, 48, [13.4], { f: 'ui', fill: C.ink });
  out += circle(0, 353.5 + extra, 9.7, surround) + circle(KEEP.w, 353.5 + extra, 9.7, surround);
  return out;
};

const keepsakeDocument = (L, style, artistMetric = 'count', attendance = null, columnMetric = 'venues', totalMetric = 'events') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 ${KEEP.w} ${KEEP.h}">${keepsake(L, style, C.ink, artistMetric, attendance, KEEP.h, columnMetric, totalMetric)}</svg>`;

SCENES.keep = {
  say: (L, style, _slot, artistMetric = 'count', attendance = null) => {
    const ja = L === 'ja';
    const line = (x, unit) => `${x.name}${x.label ? ` ${x.label}` : x.n > 1 ? ` ${x.n}${unit}` : ''}`;
    const column = (ranking, unit) => ranking.rows.map(x => line(x, unit));
    const artistRank = artistMetric === 'rate' && attendance?.rows?.length ? rateRanking(attendance) : ticketRanking(FACTS.favorites.length ? FACTS.top.favArtists : FACTS.top.artists);
    const names = [...column(artistRank, ja ? '件' : ' events'), ...column(ticketRanking(FACTS.top.venues), ja ? '日' : ' dates')];
    if (!names.length) names.push(FACTS.moments[0].title);
    return `${ja ? '記念チケット' : 'Summary ticket'}: ${names.join(ja ? '、' : ', ')}. ${ja ? `登録${FACTS.events}件、参加日数${FACTS.dates}日` : `${FACTS.events} ${plural(FACTS.events, 'event', 'events')} logged across ${FACTS.dates} ${plural(FACTS.dates, 'day', 'days')}`}. ${factSentence(L, style)}`;
  },
  draw: (b, L, { m, style, artistMetric, attendance, height = 467 }) => {
    const drop = spring((b - m.items[0]) * TIMELINE.beat, 150, 20);
    const scale = 0.9444;
    const top = 58;
    const card = group(`translate(${(W - KEEP.w * scale) / 2} ${top}) scale(${scale})`, keepsake(L, style, C.blue, artistMetric, attendance, KEEP.h, state.ticketColumnMetric, state.ticketTotalMetric), 'data-ticket="true"');
    return rect(0, 0, W, height, C.blue) + group(about(180, 260, 1, lerp(-9, 0, drop), 0, lerp(-540, 0, drop)), card);
  }
};
