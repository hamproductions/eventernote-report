const INLINE_TOP = { artist: 436, day: 210, multi: 156, weekend: 160, busiestWeekend: 180, week: 168, busiestWeek: 282, streak: 278, weekday: 336, venue: 202, gap: 214, month: 290, lineup: 136, places: 234 };
let inlineKey = '';
let inlineScrollTop = 0;
const inlineRows = () => {
  const id = current().id;
  if (['gap', 'week'].includes(id)) {
    const rows = GEO_ROWS.filter(e => (FACTS.records[id] ?? []).includes(e.id));
    return [...groupBy(rows, e => e.venueId).values()].map(list => ({ heading: list[0].venue, title: list.map(e => `${dayText(e.date, state.locale)} · ${e.title}`).join(' / ') }));
  }
  if (id === 'lineup') return FACTS.artistRanking.map(a => ({ heading: a.name, detail: `${a.events}${state.locale === 'ja' ? 'イベント' : ' events'}` }));
  if (id === 'places' && FACTS.places) return placeList().all.map(p => ({ heading: state.locale === 'ja' ? p.name : PREFECTURES[p.name] ?? p.name, detail: `${p.dates}${state.locale === 'ja' ? '日' : ' days'}` }));
  const ids = FACTS.records[id] ?? [];
  return ids.map(eventId => {
    const [date, title, venue] = EVENTS[eventId];
    return id === 'multi' ? { id: eventId, heading: venue, title: `${dayText(date, state.locale)} · ${title}` } : { id: eventId, heading: dayText(date, state.locale), title, detail: venue };
  });
};
const syncInline = () => {
  const panel = $('#inline-records');
  const top = INLINE_TOP[current().id];
  panel.hidden = !state.started || top === undefined || !FACTS.records[current().id]?.length || sceneFor(current()) === MOMENT;
  if (panel.hidden) return;
  panel.style.visibility = state.local < timeAt(current().marks.land) ? 'hidden' : 'visible';
  const svg = $('#stage');
  const matrix = svg.getScreenCTM();
  const device = $('#device').getBoundingClientRect();
  panel.style.top = `${matrix.f + top * matrix.d - device.top}px`;
  panel.style.left = `${matrix.e - device.left}px`;
  panel.style.width = `${360 * matrix.a}px`;
  const key = `${current().id}|${state.locale}`;
  if (key === inlineKey) return;
  inlineKey = key;
  inlineScrollTop = 0;
  panel.scrollTop = 0;
  panel.replaceChildren(...inlineRows().map(row => {
    const item = document.createElement('article');
    const heading = document.createElement('strong');
    heading.textContent = row.heading;
    item.append(heading);
    if (row.title) {
      const title = document.createElement('p');
      if (row.id && /^\d+$/.test(row.id)) {
        const link = document.createElement('a');
        link.href = `https://www.eventernote.com/events/${encodeURIComponent(row.id)}`;
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.textContent = row.title;
        title.append(link);
      } else title.textContent = row.title;
      item.append(title);
    }
    if (row.detail) {
      const detail = document.createElement('small');
      detail.textContent = row.detail;
      item.append(detail);
    }
    if (row.id && /^\d+$/.test(row.id)) {
      const exclude = document.createElement('button');
      exclude.type = 'button';
      exclude.className = 'exclude-event';
      exclude.dataset.eventId = row.id;
      exclude.setAttribute('aria-label', `${state.locale === 'ja' ? '参加していない' : 'Not attended'}: ${row.title}`);
      exclude.title = state.locale === 'ja' ? '参加していないイベントを除外' : 'Exclude an event you did not attend';
      exclude.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>';
      exclude.addEventListener('click', () => window.parent.postMessage({ type: 'recap:exclude', id: row.id }, location.origin));
      item.append(exclude);
    }
    return item;
  }));
};
const pauseBrowsing = () => {
  if (!state.started || state.paused) return;
  state.paused = true;
  rebase();
};
const requestPageBlob = () => new Promise((resolve, reject) => {
  const requestId = crypto.randomUUID();
  const timeout = setTimeout(() => { window.removeEventListener('message', receive); reject(new Error('Capture timed out')); }, 20000);
  const receive = event => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.requestId !== requestId) return;
    clearTimeout(timeout);
    window.removeEventListener('message', receive);
    if (event.data.blob instanceof Blob) resolve(event.data.blob);
    else reject(new Error('Capture failed'));
  };
  window.addEventListener('message', receive);
  window.parent.postMessage({ type: 'recap:capture', requestId }, location.origin);
});

const onInlineScroll = () => {
  const top = $('#inline-records').scrollTop;
  if (top === inlineScrollTop) return;
  inlineScrollTop = top;
  pauseBrowsing();
};
