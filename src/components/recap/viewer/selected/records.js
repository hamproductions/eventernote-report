const recordIds = rows => [...new Set(rows.map(row => typeof row === 'string' ? row : row.id))];
const artistRecords = name => GEO_ROWS.filter(row => row.actors.some(actor => actor.name === name || actor.id === name));
const venueRecords = (name, rows = GEO_ROWS) => rows.filter(row => row.venue === name || row.venueId === name);
const dateRecords = (date, rows = GEO_ROWS) => rows.filter(row => row.date === date);
const sourceRecords = () => {
  const previous = normalizeLog({ year: Number(FACTS.year) - 1, events: LOG.previousEvents ?? [] }).rows;
  const catalog = (state.attendance?.rows ?? []).flatMap(artist => (artist.catalog ?? []).map(event => ({ ...event, title: `Eventernote #${event.id}`, venue: '', venueId: '', actors: [] })));
  const all = normalizeLog({ ...LOG, events: LOG.allEvents ?? LOG.events }).rows;
  return new Map([...catalog, ...previous, ...all, ...GEO_ROWS].map(row => [row.id, row]));
};
const selectionRows = selection => {
  if (selection.artist) {
    const artist = state.attendance?.rows.find(row => row.name === selection.artist);
    const attended = new Set(GEO_ROWS.map(row => row.id));
    const catalog = artist?.catalog ?? [];
    const sources = sourceRecords();
    return catalog.filter(row => selection.status === 'available' || attended.has(row.id) === (selection.status !== 'missed')).map(row => sources.get(row.id));
  }
  const sources = sourceRecords();
  return (selection.ids ?? []).map(id => sources.get(id)).filter(Boolean);
};
const recordPayload = selection => encodeURIComponent(JSON.stringify(selection));
const recordAttributes = selection => `data-inspect="${recordPayload(selection)}" tabindex="0" role="button" aria-label="${escapeXml(selection.title)}"`;
const eventRecordsHtml = rows => rows.map(row => {
  const label = `${dayText(row.date, state.locale)} ${row.title}`;
  const event = /^\d+$/.test(row.id) ? `<a href="https://www.eventernote.com/events/${row.id}" target="_blank" rel="noreferrer">${escapeXml(label)}</a>` : `<b>${escapeXml(label)}</b>`;
  const selection = { title: row.venue, ids: recordIds(venueRecords(row.venueId || row.venue, rows)) };
  return `<li>${event}${row.venue ? `<button type="button" class="record-venue" data-inspect="${recordPayload(selection)}">${escapeXml(row.venue)}</button>` : ''}</li>`;
}).join('');
const renderRecordSelection = () => {
  const selection = state.recordSelection;
  const L = state.locale;
  const ja = L === 'ja';
  const rows = selectionRows(selection);
  const dates = datesOf(rows).length;
  $('#sheet-title').textContent = selection.title;
  const context = $('#record-context');
  context.hidden = false;
  context.innerHTML = `<p>${ja ? `${rows.length}件のイベント · ${dates}日` : `${rows.length} ${plural(rows.length, 'event', 'events')} · ${dates} ${plural(dates, 'date', 'dates')}`}</p>`;
  if (selection.artist) {
    const nav = document.createElement('nav');
    for (const [status, label] of [['attended', ja ? '参加' : 'Attended'], ['available', ja ? '開催' : 'Available'], ['missed', ja ? '不参加' : 'Missed']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-pressed', String(selection.status === status));
      button.addEventListener('click', () => { state.recordSelection = { ...selection, status }; renderRecordSelection(); });
      nav.append(button);
    }
    context.append(nav);
  }
  $('#list').innerHTML = rows.length ? eventRecordsHtml(rows) : `<li class="record-empty">${ja ? '該当するイベントはありません。' : 'No matching events.'}</li>`;
  $('#list').scrollTop = 0;
};
const openSheet = (open, tied = false, selection = null) => {
  pauseModal(open);
  if (open) {
    if (!state.sheet) state.sheetReturn = document.activeElement.id;
    state.tiedSheet = tied;
    state.recordSelection = selection;
  }
  state.sheet = open;
  const dialog = $('#sheet');
  dialog.dataset.tied = String(tied);
  dialog.dataset.record = String(Boolean(selection));
  dialog.hidden = !open;
  setModalInert(open ? dialog : null);
  if (open) {
    $('#record-context').hidden = true;
    if (selection) renderRecordSelection();
    else if (tied) renderTiedRecords();
    else {
      const ids = FACTS.records[current().id] ?? [];
      $('#sheet-title').textContent = UI[state.locale].heading(ids.length);
      $('#list').innerHTML = eventRecordsHtml(selectionRows({ ids }));
    }
    $('#list').scrollTop = 0;
    $('#close').focus();
  }
  rebase();
  if (!open) {
    const trigger = state.recordFocus && [...document.querySelectorAll('[data-inspect]')].find(node => node.dataset.inspect === state.recordFocus);
    (trigger || document.getElementById(state.sheetReturn) || $(state.tiedSheet ? '#ties' : '#records')).focus({ preventScroll: true });
    state.recordFocus = null;
    endBrowsing();
  }
};
const openInspection = async (selection, trigger) => {
  if (selection.action === 'traits') {
    const index = PAGES.findIndex(page => page.id === 'style');
    goTo(index, Math.min(PAGES[index].duration - .05, timeAt(PAGES[index].marks.settled + 2)));
    state.paused = true;
    rebase();
    await new Promise(resolve => requestAnimationFrame(resolve));
    const details = $('#trait-details');
    details.open = true;
    syncSceneScroll();
    details.querySelector('summary').focus();
    details.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    return;
  }
  if (!state.sheet) state.recordFocus = trigger?.dataset.inspect;
  openSheet(true, false, selection);
};
const traitRecords = id => {
  if (id === 'shafu') return GEO_ROWS.filter(row => isWorkday(row.date));
  if (id === 'hashigo') {
    const days = groupBy(GEO_ROWS.filter(row => row.venueId), row => row.date);
    return GEO_ROWS.filter(row => new Set(days.get(row.date)?.map(item => item.venueId)).size > 1);
  }
  if (id === 'ensei') return GEO_ROWS.filter(row => FACTS.travel?.ids.includes(row.id));
  if (id === 'omaitsu') {
    const artist = eventerSignals(state.attendance).find(signal => signal.id === id)?.artist;
    return artist ? selectionRows({ artist, status: 'attended' }) : [];
  }
  if (id === 'single') return artistRecords(FACTS.type.lead);
  if (id === 'dd') return GEO_ROWS.filter(row => FACTS.type.artistMix.some(artist => row.actors.some(actor => actor.name === artist.name)));
  return GEO_ROWS;
};
