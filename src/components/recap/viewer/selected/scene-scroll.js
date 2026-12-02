const layoutRows = (items, top, width, size = 16, minimum = 64, { leading = 1.4, padding = 12 } = {}) => {
  let y = top;
  const rows = items.map(item => {
    const title = typeof item === 'string' ? item : item.title ?? item.name;
    const sizes = [...new Set([size, Math.max(12, size - 2), Math.max(12, size - 4)])];
    const fontSize = sizes.find(value => wrap(title, value, width, 'ui').length <= 3) ?? sizes.at(-1);
    const lines = wrap(title, fontSize, width, 'ui');
    const height = Math.max(Math.min(minimum, 40), item.minHeight ?? 0, lines.length * fontSize * leading + padding);
    const row = { item, title, lines, fontSize, leading, padding, y, height };
    y += height;
    return row;
  });
  return { rows, bottom: y };
};

const sessionGroups = (items, top, width, headingHeight, headingSize = 0, gap = 4, textOptions = {}) => {
  let y = top;
  const rows = items.map(item => {
    const head = headingSize ? Math.max(headingHeight, wrap(item.name, headingSize, width, 'jp').length * headingSize * 1.25 + 24) : headingHeight;
    const sessions = layoutRows(item.events ?? [{ title: item.title }], y + head, width - 8, 16, textOptions.minimum ?? 36, textOptions);
    const height = sessions.bottom - y + gap;
    const row = { item, y, height, headingHeight: head, sessions };
    y += height + gap;
    return row;
  });
  return { rows, bottom: y };
};
const sessionText = (sessions, x, width, ink) => sessions.rows.map((row, index) =>
  (index ? path(`M${x} ${row.y - 3}h${width}`, 'none', `stroke="${ink}" stroke-opacity=".2"`) : '') + block(row.lines, x, row.y + row.fontSize + row.padding / 2, row.fontSize, row.fontSize * row.leading, { f: 'ui', fill: ink })
).join('');

const sceneLayout = (id, locale) => {
  const facts = FACTS;
  if (id === 'day' && facts.peak) return layoutRows(facts.peak.labels, 210, 278, 16, 68);
  if (id === 'multi' && facts.rooms) {
    let y = 150;
    const rows = facts.rooms.places.flatMap(place => place.events.map(event => ({ ...event, venue: place.name }))).map(event => {
      const fontSize = [24, 22, 20, 18, 16].find(size => wrap(event.title, size, 324, 'ui').length <= 3) ?? 16;
      const lines = wrap(event.title, fontSize, 324, 'ui');
      const venueLines = wrap(event.venue, 12, 324, 'ui');
      const height = lines.length * fontSize * 1.4 + venueLines.length * 16.8 + 20;
      const row = { event, y, height, lines, venueLines, fontSize };
      y += height;
      return row;
    });
    return { rows, bottom: y };
  }
  if (id === 'weekend' && facts.hops) {
    let y = 160;
    const rows = facts.hops.shown.map(hop => {
      const top = y;
      const sessions = hop.places.flatMap(place => place.events.map(event => ({ ...event, venue: place.name }))).map(event => {
        const fontSize = [18, 16, 14, 12].find(size => wrap(event.title, size, 236, 'ui').length <= 3) ?? 12;
        const lines = wrap(event.title, fontSize, 236, 'ui');
        const venueLines = wrap(event.venue, 12, 236, 'ui');
        const height = lines.length * fontSize * 1.4 + venueLines.length * 16.8 + 16;
        const row = { event, y, height, lines, venueLines, fontSize };
        y += height;
        return row;
      });
      y += 4;
      return { y: top, height: y - top, sessions };
    });
    return { rows, bottom: y };
  }
  if (id === 'week' && facts.week) return layoutRows(facts.week.stops, 170, 232, 20, 72);
  if (id === 'busiestWeek' && facts.busiestWeek) return layoutRows(facts.busiestWeek.strips, 284, 240, 16, 72);
  if (id === 'streak' && facts.streak) return sessionGroups(facts.streak.strips, 278, 238, 8);
  if (id === 'weekday' && facts.weekday) return sessionGroups(facts.weekday.shown, 336, 254, 0, 0, 1, { leading: 1.25, padding: 6, minimum: 26 });
  if (id === 'month' && facts.month) return layoutRows(facts.month.strips, 296, 240, 16, 72);
  if (id === 'venue' && facts.venue) return sessionGroups(facts.venue.chapters, 204, 232, 42);
  if (id === 'places' && facts.places) return { rows: [], bottom: 550 + Math.ceil(placeList().all.length / 2) * 36 };
  if (id === 'lineup' && facts.lineup) return { rows: [], bottom: 108 + lineupRows().reduce((sum, row) => sum + row.height, 0) + (facts.lineupTied ? 36 : 0) };
  if (id === 'gap' && facts.roam) return layoutRows(facts.roam.names, 248, 324, 26, 44);
  if (id === 'busiestWeekend' && facts.busiestWeekend) {
    const cols = [facts.busiestWeekend.sat, facts.busiestWeekend.sun].map(date => layoutRows(facts.busiestWeekend.strips.filter(item => item.date === date), 250, 128, 15, 94));
    return { cols, bottom: Math.max(...cols.map(col => col.bottom)) };
  }
  return { rows: [], bottom: 584 };
};

const HERO_HEIGHT = { day: 200, multi: 150, weekend: 158, busiestWeekend: 250, week: 168, busiestWeek: 274, streak: 270, weekday: 336, venue: 200, gap: 248, month: 290, lineup: 108, places: 184 };
const fitSceneLayout = (layout, height) => {
  if (layout.bottom >= height - 8) return layout;
  const fill = rows => {
    if (!rows.length) return;
    const extra = (height - 8 - rows.at(-1).y - rows.at(-1).height) / rows.length;
    rows.forEach((row, i) => {
      const offset = extra * i;
      row.y += offset;
      row.height += extra;
      if (row.sessions?.rows) row.sessions.rows.forEach(session => { session.y += offset + extra / 2; });
    });
  };
  if (layout.cols) layout.cols.forEach(col => fill(col.rows));
  else fill(layout.rows);
  if (layout.cols || layout.rows.length) layout.bottom = height - 8;
  return layout;
};
let userScrolling = false;
let scrollRelease = 0;
let automaticScroll = null;
const sceneContentHeight = () => $('#stage').getBoundingClientRect().height + (CHROME.height - 48) * $('#story').clientWidth / W + ($('#trait-details').hidden ? 0 : $('#trait-details').getBoundingClientRect().height) + $('#browsebar').getBoundingClientRect().height;
const storyDuration = () => Math.max(current().duration, settledTime() + 2 + Math.min(55, Math.max(0, $('#story').scrollHeight - $('#story').clientHeight) / 85));
const beginBrowsing = () => { state.browsing = true; clearTimeout(scrollRelease); };
const endBrowsing = () => {
  if (userScrolling) return;
  state.browsing = false;
  state.timerBase = performance.now() - state.elapsed * 1000;
  state.scrollFrom = $('#story').scrollTop;
  state.scrollAt = state.elapsed;
};
const autoScrollStory = () => {
  if (reducedMotion.matches || state.browsing || state.local < settledTime()) return;
  const story = $('#story');
  const start = Math.max(settledTime() + .15, state.scrollAt);
  const duration = Math.max(.1, storyDuration() - .8 - start);
  const time = clamp(state.elapsed - start, 0, duration);
  const ramp = Math.min(.45, duration / 4);
  const speed = 1 / (duration - ramp);
  const progress = time < ramp ? speed * time * time / (2 * ramp) : time > duration - ramp ? 1 - speed * (duration - time) ** 2 / (2 * ramp) : speed * (time - ramp / 2);
  const next = lerp(state.scrollFrom, Math.max(0, story.scrollHeight - story.clientHeight), progress);
  if (Math.abs(story.scrollTop - next) > .01) {
    story.scrollTop = next;
    automaticScroll = story.scrollTop;
  }
};
const syncSceneScroll = () => {
  const story = $('#story');
  const key = `${current().id}|${state.locale}|${state.theme}`;
  if (story.dataset.scene !== key) {
    story.dataset.scene = key;
    $('#chart-tooltip').hidden = true;
    automaticScroll = 0;
    story.scrollTop = 0;
  }
  const rail = $('#venue-rail');
  rail.toggleAttribute('hidden', !state.started || current().id !== 'venue');
  rail.style.top = `${CHROME.height * story.clientWidth / W}px`;
  rail.style.height = `${story.clientHeight - CHROME.height * story.clientWidth / W}px`;
  const hero = $('#scene-heading');
  const top = HERO_HEIGHT[current().id] ?? 48;
  hero.toggleAttribute('hidden', !state.started || top <= 48);
  hero.setAttribute('viewBox', `0 48 360 ${top - 48}`);
  hero.style.height = `${(top - 48) * story.clientWidth / W}px`;
  hero.style.marginBottom = `${-(top - 48) * story.clientWidth / W}px`;
  hero.style.top = `${CHROME.height * story.clientWidth / W}px`;
  $('#scroll-down').textContent = state.locale === 'ja' ? '続きを見る ↓' : 'See more ↓';
  const browsing = tiedGroups().length > 0;
  $('#browsebar').hidden = !state.started || !browsing;
  const artBottom = sceneContentHeight();
  const scrollable = state.started && artBottom > $('#device').clientHeight - (current().id === 'keep' ? 0 : $('#keepbar').getBoundingClientRect().height) + 8;
  $('#device').dataset.scrollable = String(scrollable);
  $('#scroll-down').hidden = !scrollable;
  $('#page-next').hidden = !state.started || current().id === 'keep';
  $('#page-next').textContent = state.locale === 'ja' ? '次へ →' : 'Next →';
  $('#device').dataset.next = String(state.started && current().id !== 'keep');
  $('#scroll-down').textContent = story.scrollTop + story.clientHeight >= artBottom - 8 ? (state.locale === 'ja' ? '上に戻る ↑' : 'Back to top ↑') : (state.locale === 'ja' ? '続きを見る ↓' : 'See more ↓');
  $('#back-top').hidden = scrollable || story.scrollTop < 48 || artBottom <= story.clientHeight;
  $('#back-top').setAttribute('aria-label', state.locale === 'ja' ? '上に戻る' : 'Back to top');
  $('#device').dataset.browse = String(state.started && browsing);
};
const onStoryScroll = () => {
  $('#chart-tooltip').hidden = true;
  const automatic = automaticScroll !== null && Math.abs($('#story').scrollTop - automaticScroll) < 1;
  automaticScroll = null;
  if (!automatic) {
    beginBrowsing();
    scrollRelease = setTimeout(endBrowsing, 180);
  }
  syncSceneScroll(); syncChromeTargets(); updateMetricEdit();
};
const bindStoryNavigation = () => {
  const story = $('#story');
  $('#trait-details').addEventListener('toggle', () => { syncSceneScroll(); syncChromeTargets(); });
  let down = null;
  const chartTip = target => {
    const tip = $('#chart-tooltip');
    tip.hidden = !target;
    if (!target) { endBrowsing(); return; }
    beginBrowsing();
    tip.textContent = target.dataset.chartLabel;
    const box = target.getBoundingClientRect();
    const device = $('#device').getBoundingClientRect();
    tip.style.top = `${Math.max(52, box.top - device.top - 38)}px`;
    tip.style.left = `${clamp(box.x - device.x - tip.offsetWidth / 2 + box.width / 2, 12, device.width - tip.offsetWidth - 12)}px`;
  };
  story.addEventListener('pointerover', event => { const bar = event.target.closest('[data-chart-label]'); if (bar) chartTip(bar); });
  story.addEventListener('pointerout', event => { if (event.target.closest('[data-chart-label]') && !event.relatedTarget?.closest?.('[data-chart-label]')) chartTip(null); });
  story.addEventListener('focusin', event => { const bar = event.target.closest('[data-chart-label]'); if (bar) chartTip(bar); });
  story.addEventListener('focusout', event => { if (event.target.closest('[data-chart-label]')) chartTip(null); });
  story.addEventListener('keydown', event => { const bar = event.target.closest('[data-chart-label]'); if (bar && ['Enter', ' '].includes(event.key)) { event.preventDefault(); chartTip(bar); } });
  story.addEventListener('click', event => { const bar = event.target.closest('[data-chart-label]'); if (bar) chartTip(bar); else if (!$('#chart-tooltip').hidden) chartTip(null); });
  story.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !state.started || modalOpen() || event.target.closest('button,select,summary')) return;
    const datum = event.target.closest('[data-inspect],a[data-event]');
    if (datum ? isDatumHit(event) : event.target.closest('a,[data-chart-label]')) return;
    userScrolling = true;
    beginBrowsing();
    down = { x: event.clientX, y: event.clientY, scroll: story.scrollTop };
  });
  const release = event => {
    userScrolling = false;
    endBrowsing();
    if (!down) return;
    const start = down;
    down = null;
    const dx = event.clientX - start.x;
    if (event.type !== 'pointerup' || Math.abs(event.clientY - start.y) > 20 || Math.abs(story.scrollTop - start.scroll) > 2) return;
    if (Math.abs(dx) > 50) navigate(dx < 0 ? 1 : -1);
    else if (event.clientY > CHROME.height * story.clientWidth / W) navigate(event.clientX < story.clientWidth / 3 ? -1 : 1);
  };
  story.addEventListener('pointerup', release);
  story.addEventListener('pointercancel', release);
  story.addEventListener('wheel', () => { automaticScroll = null; beginBrowsing(); scrollRelease = setTimeout(endBrowsing, 180); }, { passive: true });
  $('#scroll-down').addEventListener('click', () => { beginBrowsing(); if (story.scrollTop + story.clientHeight >= sceneContentHeight() - 8) story.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' }); else story.scrollBy({ top: story.clientHeight * .7, behavior: reducedMotion.matches ? 'instant' : 'smooth' }); scrollRelease = setTimeout(endBrowsing, 500); });
  $('#page-next').addEventListener('click', () => navigate(1));
  $('#back-top').addEventListener('click', () => { beginBrowsing(); story.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' }); scrollRelease = setTimeout(endBrowsing, 500); });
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
