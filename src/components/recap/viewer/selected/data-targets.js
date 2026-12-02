const dataTargets = (layout, height) => {
  const id = current().id;
  const L = state.locale;
  const ja = L === 'ja';
  if (id === 'favoriteSplit') return [];
  const scope = GEO_ROWS.filter(row => (FACTS.records[id] ?? []).includes(row.id));
  const targets = [];
  const add = (box, title, rows, options = {}) => targets.push({ box, selection: { title, ids: recordIds(rows), ...options } });
  const event = (box, row, graphic = false) => { if (row) targets.push({ box, selection: { title: row.title, ids: [row.id] }, eventId: row.id, graphic }); };
  const date = (box, iso, rows = scope, options = {}) => add(box, dayText(iso, L), dateRecords(iso, rows), options);
  const venue = (box, name, rows = scope, key = name) => add(box, name, venueRecords(key, rows));
  const artist = (box, name, rows = artistRecords(name)) => add(box, name, rows);
  if (sceneFor(current()) === MOMENT) {
    const moment = momentFor(id);
    event([0, 48, 360, height - 48], GEO_ROWS.find(row => row.id === moment.id));
    return targets;
  }
  const pageTitle = UI[L].heading(scope.length);
  if (id !== 'keep') add([0, 48, 360, (HERO_HEIGHT[id] ?? 190) - 48], pageTitle, scope.length ? scope : GEO_ROWS);
  if (id === 'intro') {
    const compareTop = FACTS.compare ? height - 78 : height - 18;
    const heatTop = compareTop - 112 - (FACTS.compare ? 10 : 0);
    add([0, 48, 360, heatTop - 48], FACTS.year, GEO_ROWS);
    add([12, heatTop, 336, 112], FACTS.year, GEO_ROWS);
    const offset = new Date(`${FACTS.year}-01-01T00:00:00Z`).getUTCDay();
    const days = Math.round((Date.parse(`${Number(FACTS.year) + 1}-01-01`) - Date.parse(`${FACTS.year}-01-01`)) / DAY);
    const cols = Math.ceil((offset + days) / 7);
    const x0 = (360 - (cols * 5.8 - 1)) / 2;
    for (let i = 0; i < days; i++) date([x0 + Math.floor((offset + i) / 7) * 5.8, heatTop + 30 + (offset + i) % 7 * 5.8, 5.8, 5.8], addDays(`${FACTS.year}-01-01`, i), GEO_ROWS, { graphic: true });
    if (FACTS.compare) add([12, compareTop, 336, 60], ja ? `${FACTS.compare.prevYear}年との比較` : `Comparison with ${FACTS.compare.prevYear}`, [...GEO_ROWS, ...normalizeLog({ year: Number(FACTS.year) - 1, events: LOG.previousEvents ?? [] }).rows]);
  } else if (id === 'artist') {
    artist([0, 48, 360, height - 48], FACTS.artist.name);
    FACTS.artist.months.forEach((n, i) => add([16 + i * 15.8, height - 176, 15.8, 64], `${FACTS.artist.name} · ${monthName(i + 1, L)} · ${n}`, artistRecords(FACTS.artist.name).filter(row => +row.date.slice(5, 7) === i + 1), { chart: true }));
    FACTS.artistRanking.slice(1, 4).forEach((row, i) => artist([0, height - 104 + i * 30, 226, 30], row.name));
  } else if (id === 'day') {
    layout.rows.forEach((row, i) => event([46, row.y + 4, 298, row.height - 8], scope[i]));
    if (FACTS.peak.place) venue([0, 156, 360, 44], FACTS.peak.place);
  } else if (id === 'multi') {
    date([0, 48, 360, 102], FACTS.rooms.date);
    layout.rows.forEach(row => {
      const textTop = row.y + (row.height - row.lines.length * row.fontSize * 1.4 - row.venueLines.length * 16.8) / 2;
      event([12, textTop, 336, row.lines.length * row.fontSize * 1.4], row.event);
      venue([12, textTop + row.lines.length * row.fontSize * 1.4, 336, row.venueLines.length * 16.8 + 8], row.event.venue, scope, row.event.venueId || row.event.venue);
    });
  } else if (id === 'weekend') {
    layout.rows.forEach((row, i) => {
      const iso = FACTS.hops.shown[i].date;
      date([0, row.y, 108, row.height], iso);
      row.sessions.forEach(session => {
        event([108, session.y, 248, session.lines.length * session.fontSize * 1.4 + 8], session.event);
        venue([108, session.y + session.lines.length * session.fontSize * 1.4 + 8, 248, session.venueLines.length * 16.8 + 8], session.event.venue, dateRecords(iso, scope), session.event.venueId || session.event.venue);
      });
    });
  } else if (id === 'week') {
    layout.rows.forEach((row, i) => { const stop = FACTS.week.stops[i]; date([0, row.y, 104, row.height], stop.date); add([104, row.y, 256, row.height], stop.name, stop.ids); });
  } else if (id === 'busiestWeekend') {
    [FACTS.busiestWeekend.sat, FACTS.busiestWeekend.sun].forEach((iso, c) => {
      const x = c ? 184 : 12;
      date([x, 192, 164, 52], iso);
      const rows = dateRecords(iso, scope);
      layout.cols[c].rows.forEach((row, i) => event([x + 10, row.y + 3, 144, row.height - 8], rows[i]));
    });
  } else if (id === 'busiestWeek' || id === 'month') {
    const x = id === 'month' ? 96 : 94;
    layout.rows.forEach((row, i) => { date([12, row.y, x - 12, row.height], scope[i].date); event([x, row.y, 348 - x, row.height], scope[i]); });
    if (id === 'month') FACTS.heatmap.months.forEach((n, i) => add([18 + i * 27, 190, 27, 96], `${monthName(i + 1, L)} · ${n}`, GEO_ROWS.filter(row => +row.date.slice(5, 7) === i + 1), { chart: true }));
    else for (let i = 0; i < 7; i++) date([18 + i * 46, 148, 46, 124], addDays(FACTS.busiestWeek.dates[0], i), scope, { chart: true });
  } else if (['streak', 'weekday', 'venue'].includes(id)) {
    layout.rows.forEach(row => {
      const dates = row.item.dates ?? [row.item.date];
      add([0, row.y, id === 'venue' ? 254 : 92, id === 'venue' ? row.headingHeight : row.height], spanText(dates, L), scope.filter(event => dates.includes(event.date)));
      row.sessions.rows.forEach(session => event([id === 'venue' ? 18 : id === 'weekday' ? 94 : 96, session.y, id === 'venue' ? 232 : id === 'weekday' ? 254 : 238, session.height], session.item));
    });
    if (id === 'weekday') for (let i = 0; i < 5; i++) add([i * 72, 192, 72, 142], ja ? `${'月火水木金'[i]}曜日` : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][i], scope.filter(row => new Date(row.date).getUTCDay() === i + 1));
    if (id === 'venue') venue([0, 48, 254, 152], FACTS.venue.name);
    if (id === 'streak') for (let i = 0; i < Math.min(FACTS.streak.days, 12); i++) date([16 + i * 312 / Math.max(1, Math.min(FACTS.streak.days, 12) - 1), 240, 16, 24], addDays(FACTS.streak.start, i), scope, { graphic: true });
  } else if (id === 'gap') {
    artist([0, 48, 360, 102], FACTS.roam.name);
    layout.rows.forEach((row, i) => add([0, row.y, 360, row.height], FACTS.roam.names[i], FACTS.roam.sources[i]));
  } else if (id === 'lineup') {
    let y = 108;
    lineupRows().forEach(row => {
      const size = [44, 36, 28][row.rank] ?? 26;
      const h = Math.max(...row.names.map(name => wrap(name, size, 260, 'jp').length)) * size * 1.15 + 12;
      artist([0, y, 360, h], row.names[0]);
      y += h;
    });
  } else if (id === 'places') {
    placeList().all.forEach((place, i) => {
      const rows = GEO_ROWS.filter(row => { const at = locate(LOG.places?.[row.venueId]); return at && [at.country, at.prefecture, at.city].includes(place.name); });
      add([i % 2 ? 186 : 12, 528 + Math.floor(i / 2) * 36, 162, 36], ja ? place.name : PREFECTURES[place.name] ?? countryName(place.name, L), rows);
    });
    add([12, height - 32, 336, 28], ja ? '住所の確認状況' : 'Address coverage', GEO_ROWS);
  } else if (id === 'style') {
    add([0, 48, 360, 180], ja ? '他のタイプを見る' : 'View other traits', [], { action: 'traits' });
    add([0, 228, 360, 42], STANDOUT[L].sub, traitRecords(STANDOUT.id));
    if (STANDOUT.evidence?.kind === 'omaitsu') {
      const ev = STANDOUT.evidence;
      add([12, 278, 336, 112], ev.name, [], { artist: ev.name, status: 'attended' });
      ['attended', 'available', 'missed'].forEach((status, i) => add([20 + i * 108, 396, 104, 58], ev.name, [], { artist: ev.name, status }));
      const cardH = Math.min(Math.max(276, height - 302), Math.max(256, Math.max(276, height - 302) - 8));
      const cols = Math.min(30, Math.max(5, Math.ceil(Math.sqrt(ev.total * (W - 52) / Math.max(32, cardH - 218)))));
      const gridRows = Math.ceil(ev.total / cols);
      const dotSize = Math.min(24, (W - 52 - (cols - 1) * 2) / cols, (cardH - 218 - (gridRows - 1) * 2) / gridRows);
      const left = (W - cols * dotSize - (cols - 1) * 2) / 2;
      const catalog = [...selectionRows({ artist: ev.name, status: 'attended' }), ...selectionRows({ artist: ev.name, status: 'missed' })];
      if (dotSize >= 2 && catalog.length === ev.total) catalog.forEach((row, i) => event([left + i % cols * (dotSize + 2), 468 + Math.floor(i / cols) * (dotSize + 2), dotSize, dotSize], row, true));
      else add([12, 468, 336, height - 492], ev.name, [], { artist: ev.name, status: 'available' });
    } else if (STANDOUT.evidence?.kind === 'dd') {
      const artists = STANDOUT.evidence.artists.slice(0, 5);
      const rowH = (Math.max(276, height - 302) - 26) / artists.length;
      artists.forEach((row, i) => artist([12, 278 + i * rowH, 336, rowH - 6], row.name));
    } else add([0, 278, 360, height - 278], ja ? '集計対象のイベント' : 'Events behind this score', traitRecords(STANDOUT.id));
  }
  return targets;
};
const ticketTargets = () => {
  const ticket = $('#stage [data-ticket]');
  const height = ticket.getBBox().height;
  const extra = height - KEEP.h;
  const rowHeight = 43 + extra / 5;
  const rate = state.artistMetric === 'rate' && state.attendance?.rows?.length;
  const columns = ticketColumns(state.locale, state.artistMetric, state.attendance, state.ticketColumnMetric);
  const targets = [];
  columns.forEach((column, c) => {
    const x = columns.length > 1 ? 16 + c * 170 : 16;
    const width = columns.length > 1 ? 158 : 328;
    column.rows.forEach((row, i) => targets.push({
      box: [x, 104 + i * rowHeight, width, rowHeight],
      selection: column.isArtist && rate
        ? { title: row.name, artist: row.name, status: 'attended' }
        : { title: row.name, ids: column.isArtist ? row.ids ?? recordIds(artistRecords(row.name)) : row.ids }
    }));
  });
  const total = ticketTotalMetrics()[state.ticketTotalMetric] ?? ticketTotalMetrics().events;
  targets.push({ box: [16, 348 + extra, 158, 98], selection: { title: `${total.title[state.locale]} · ${total.value} ${total.unit[state.locale]}`, ids: total.ids } });
  targets.push({ box: [184, 354 + extra, 158, 88], selection: { title: STYLES[state.style][state.locale].label, ...(state.style === 'type' ? { action: 'traits' } : {}), ids: state.style === 'type' ? recordIds(traitRecords(STANDOUT.id)) : FACTS.records[({ hops: 'weekend', roam: 'gap' })[state.style] ?? state.style] ?? recordIds(GEO_ROWS) } });
  return targets;
};
const bindDatum = (node, target, keyboard = true) => {
  const ns = 'http://www.w3.org/2000/svg';
  const link = target.eventId && /^\d+$/.test(target.eventId);
  const wrapper = document.createElementNS(ns, link ? 'a' : 'g');
  if (link) {
    wrapper.dataset.event = target.eventId;
    wrapper.setAttribute('href', `https://www.eventernote.com/events/${target.eventId}`);
    wrapper.setAttribute('target', '_blank'); wrapper.setAttribute('rel', 'noreferrer');
  } else {
    wrapper.dataset.inspect = recordPayload(target.selection);
    wrapper.setAttribute('role', 'button');
  }
  wrapper.setAttribute('tabindex', keyboard ? '0' : '-1');
  wrapper.setAttribute('aria-label', target.selection.title);
  if (target.selection.chart) wrapper.dataset.chartLabel = target.selection.title;
  node.before(wrapper); wrapper.append(node);
  return wrapper;
};
const datumBounds = (node, root) => {
  const box = node.getBBox();
  const matrix = root.getScreenCTM().inverse().multiply(node.getScreenCTM());
  return { x: matrix.a * (box.x + box.width / 2) + matrix.c * (box.y + box.height / 2) + matrix.e, y: matrix.b * (box.x + box.width / 2) + matrix.d * (box.y + box.height / 2) + matrix.f, matrix };
};
const decorateData = (root, targets) => {
  const seen = new Set();
  const groups = new Map();
  const nodes = [...root.querySelectorAll('text,rect,circle')].map(node => ({ node, point: datumBounds(node, root), parent: node.parentNode }));
  for (const { node, point, parent } of nodes) {
    const text = node.tagName === 'text';
    const target = targets.findLast(target => {
      const [x, y, w, h] = target.box;
      if (!text && !target.graphic && !target.selection.chart && !target.selection.graphic) return false;
      if (!text && (node.getAttribute('fill') === 'transparent' || +node.getAttribute('width') > 40)) return false;
      return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
    });
    if (!target) continue;
    const key = target.eventId ?? recordPayload(target.selection);
    const prior = target.eventId ? groups.get(key) : null;
    if (prior?.parent === parent) prior.wrapper.append(node);
    else {
      const wrapper = bindDatum(node, target, !seen.has(key));
      if (target.eventId) groups.set(key, { parent, wrapper });
    }
    seen.add(key);
  }
};
const cloneDatum = (text, root, destination, target) => {
  const clone = text.cloneNode(true);
  const matrix = datumBounds(text, root).matrix;
  clone.setAttribute('transform', `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`);
  clone.setAttribute('fill', 'transparent'); clone.removeAttribute('stroke');
  clone.style.pointerEvents = 'visiblePainted';
  destination.append(clone); bindDatum(clone, target, false);
};
const syncDataTargets = (layout, height) => {
  const svg = $('#stage');
  const ready = state.started;
  const targets = ready ? dataTargets(layout, height) : [];
  if (ready && current().id === 'keep') decorateData(svg.querySelector('[data-ticket]'), ticketTargets());
  else decorateData(svg, targets);
  const hero = $('#scene-heading');
  const rail = $('#venue-rail');
  for (const node of [hero, rail]) node.querySelector('[data-targets]')?.remove();
  const headTargets = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  headTargets.dataset.targets = ''; hero.append(headTargets);
  const railTargets = headTargets.cloneNode(); rail.append(railTargets);
  if (ready) for (const text of svg.querySelectorAll('#scene-art text')) {
    const point = datumBounds(text, svg);
    const marker = text.closest('[data-inspect],a[data-event]');
    if (marker && point.y >= 48 && point.y < (HERO_HEIGHT[current().id] ?? 48)) cloneDatum(text, svg, headTargets, { selection: marker.dataset.inspect ? JSON.parse(decodeURIComponent(marker.dataset.inspect)) : { title: marker.getAttribute('aria-label') }, eventId: marker.dataset.event });
    if (current().id === 'venue' && point.x >= 270 && point.y >= 48) cloneDatum(text, svg, railTargets, { selection: { title: FACTS.venue.name, ids: FACTS.records.venue } });
  }
  if (ready && current().id === 'places') for (const path of svg.querySelectorAll('[data-prefecture]')) {
    const name = path.dataset.prefecture;
    const selection = { title: state.locale === 'ja' ? name : PREFECTURES[name], ids: recordIds(GEO_ROWS.filter(row => locate(LOG.places?.[row.venueId])?.prefecture === name)) };
    path.setAttribute('data-inspect', recordPayload(selection));
    path.setAttribute('role', 'button'); path.setAttribute('tabindex', '0'); path.setAttribute('aria-label', selection.title);
  }
};
const textHitCache = new Map();
const textHitContext = document.createElement('canvas').getContext('2d');
const isDatumHit = event => {
  const text = event.target.closest('text');
  if (!text) return true;
  const style = getComputedStyle(text);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const key = `${font}|${text.textContent}`;
  let metrics = textHitCache.get(key);
  if (!metrics) {
    textHitContext.font = font;
    metrics = textHitContext.measureText(text.textContent);
    textHitCache.set(key, metrics);
    if (textHitCache.size > 256) textHitCache.delete(textHitCache.keys().next().value);
  }
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(text.getScreenCTM().inverse());
  return point.x >= -metrics.actualBoundingBoxLeft - 1 && point.x <= metrics.actualBoundingBoxRight + 1 && point.y >= -metrics.actualBoundingBoxAscent - 1 && point.y <= metrics.actualBoundingBoxDescent + 1;
};
const bindDataTargets = () => {
  let point = null;
  let hover = null;
  $('#device').addEventListener('pointermove', event => {
    const target = event.target.closest('[data-inspect],a[data-event]');
    if (hover && hover !== target) delete hover.dataset.ink;
    if (target) target.toggleAttribute('data-ink', isDatumHit(event));
    hover = target;
  });
  $('#device').addEventListener('pointerdown', event => {
    if (!event.target.closest('[data-inspect],a[data-event]') || !isDatumHit(event)) return;
    point = { x: event.clientX, y: event.clientY };
    if (!modalOpen()) beginBrowsing();
  });
  $('#device').addEventListener('click', event => {
    const target = event.target.closest('[data-inspect],a[data-event]');
    if (!target) return;
    if (event.detail && !isDatumHit(event)) { event.preventDefault(); return; }
    if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 10) { event.preventDefault(); point = null; return; }
    point = null;
    if (target.dataset.inspect) { event.preventDefault(); openInspection(JSON.parse(decodeURIComponent(target.dataset.inspect)), target); }
    else if (!modalOpen()) { state.paused = true; rebase(); }
  });
  $('#device').addEventListener('keydown', event => {
    const target = event.target.closest('[data-inspect]');
    if (target && ['Enter', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); openInspection(JSON.parse(decodeURIComponent(target.dataset.inspect)), target); }
  });
  $('#device').addEventListener('focusin', event => { if (!modalOpen() && event.target.closest('[data-inspect],a[data-event]')) beginBrowsing(); });
  $('#device').addEventListener('focusout', event => { if (!modalOpen() && !event.relatedTarget?.closest?.('[data-inspect],a[data-event]')) endBrowsing(); });
  document.addEventListener('pointerup', () => { if (!modalOpen()) endBrowsing(); });
};
