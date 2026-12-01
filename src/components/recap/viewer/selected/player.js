const HOLD_MS = 220;
const STALL_MS = 1000;
const stored = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const remember = (key, value) => {
  try { localStorage.setItem(key, value); } catch { return; }
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const state = { page: 0, local: 0, locale: 'ja', theme: 'eventernote', style: DEFAULT_STYLE, artistMetric: 'count', attendance: null, muted: stored('recap-muted') === 'true', started: false, ready: false, paused: reducedMotion.matches, last: 0, holding: false, sheet: false, about: false, picker: false, metricOnly: false, base: 0, key: '' };
const $ = (selector) => document.querySelector(selector);

const UI = {
  ja: { records: '一覧を見る', recordsAria: (n) => `イベント一覧を見る（${n}件）`, resume: '▶ 再開', close: '閉じる', about: '情報', save: '保存', share: 'シェア', replay: '最初から', saved: '画像を保存しました。', failed: '画像を作れませんでした。もう一度お試しください。', audio: '音声を再生できません。ミュートで続けます。', shareFailed: '共有できませんでした。画像を保存してください。', heading: (n) => `このページのイベント ${n}件`, pickerTitle: 'チケットに載せる記録を選ぶ', change: '載せる記録', title: `Eventernote ${FACTS.year}まとめ`, lead: ['Eventernote', 'まとめ'], start: 'はじめる', loading: '読み込み中', none: 'この年のイベントがありません', credits: '出典・音源', source: (n) => `公開イベノ登録 ${n}件。登録は来場の記録ではありません。`, music: '音楽：魔王魂「シャイニングスター」カラオケ版（森田交一）。効果音：Kenney（CC0）。', switch: 'Switch to English', previous: '前のページ', next: '次のページ', sound: '音声' },
  en: { records: 'Events', recordsAria: (n) => `Browse ${n} source ${plural(n, 'event', 'events')}`, resume: '▶ Resume', close: 'Close', about: 'About', save: 'Save', share: 'Share', replay: 'Start over', saved: 'Image saved.', failed: 'Could not create the image. Try again.', audio: 'Audio could not play. Continuing muted.', shareFailed: 'Sharing failed. Save the image instead.', heading: (n) => `${n} source ${plural(n, 'event', 'events')}`, pickerTitle: 'Pick a stat for your ticket', change: 'Ticket stat', title: `Eventernote ${FACTS.year} Recap`, lead: ['Eventernote', 'Recap'], start: 'Start', loading: 'Loading', none: 'No events logged this year', credits: 'Sources and audio', source: (n) => `${n} public Eventernote ${plural(n, 'entry', 'entries')}. Entries are not attendance records.`, music: 'Music: Shining Star instrumental by Koichi Morita / Maou Damashii. Sound effects: Kenney, CC0.', switch: '日本語に切り替える', previous: 'Previous page', next: 'Next page', sound: 'Sound' }
};

const current = () => PAGES[state.page];
const settledTime = () => Math.min(current().duration - 0.05, timeAt(current().marks.settled + 2));
const modalOpen = () => state.sheet || state.picker || state.about;
const running = () => state.started && !state.paused && !state.holding && !modalOpen() && !document.hidden;

const label = (selector, text) => {
  const element = $(selector);
  element.textContent = text;
  element.setAttribute('aria-label', text);
};

const syncControls = () => {
  const t = UI[state.locale];
  const { id, wait } = current();
  const device = $('#device');
  const recIds = FACTS.records[id];
  const locationCount = id === 'places' && FACTS.places ? placeList().all.length : 0;
  document.documentElement.lang = state.locale;
  document.title = t.title;
  $('h1').textContent = t.title;
  syncAbout();
  $('#source').textContent = t.source(FACTS.events);
  $('#music').textContent = t.music;
  $('#year').textContent = FACTS.year;
  $('#landing').hidden = state.started;
  $('#lead').replaceChildren(...t.lead.map((line) => Object.assign(document.createElement('span'), { textContent: line })));
  $('#start').disabled = !state.ready || !FACTS.events;
  label('#start', !state.ready ? t.loading : FACTS.events ? t.start : t.none);
  device.lang = state.locale;
  device.dataset.page = id;
  device.dataset.paused = String(state.paused);
  $('#records').hidden = true;
  if (recIds?.length) {
    const recBtn = $('#records');
    recBtn.textContent = locationCount ? (state.locale === 'ja' ? '開催地一覧' : 'Places') : t.records;
    recBtn.dataset.count = String(locationCount || recIds.length);
    recBtn.setAttribute('aria-label', locationCount ? (state.locale === 'ja' ? `開催地${locationCount}か所を見る` : `Browse ${locationCount} locations`) : t.recordsAria(recIds.length));
  }
  $('#resume').hidden = !state.started || !state.paused || modalOpen() || Boolean(wait);
  $('#resume').setAttribute('aria-label', t.resume);
  $('#resume').innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>';
  for (const id of ['share', 'save', 'replay', 'about']) iconLabel(id, t[id]);
  label('#close', t.close);
  label('#picker-close', t.close);
  $('#locale').setAttribute('aria-label', t.switch);
  $('#mute').setAttribute('aria-label', t.sound);
  $('#mute').setAttribute('aria-pressed', String(!state.muted));
  $('#prev').setAttribute('aria-label', t.previous);
  $('#next').setAttribute('aria-label', t.next);
  $('#change').setAttribute('aria-label', t.change);
  $('#keepbar').hidden = !state.started;
  $('#change').hidden = id !== 'keep' || Object.keys(STYLES).length < 2;
  for (const zone of ['#prev', '#next']) $(zone).hidden = !state.started;
  syncMetricPicker();
};

const render = () => {
  if (!FACTS.events) return;
  const total = Math.round(current().duration * TIMELINE.fps);
  const frame = Math.min(total - 1, Math.round(state.local * TIMELINE.fps)) / TIMELINE.fps;
  const height = current().id === 'keep' ? $('#stage').clientHeight / $('#stage').clientWidth * 360 : 640;
  const key = `${height}|${state.page}|${frame}|${state.locale}|${state.theme}|${state.style}|${state.artistMetric}|${JSON.stringify(state.attendance)}|${state.muted}`;
  if (key === state.key) return;
  state.key = key;
  const svg = $('#stage');
  svg.setAttribute('viewBox', `0 0 360 ${height}`);
  svg.innerHTML = renderPage(state.page, frame, { locale: state.locale, muted: state.muted, style: state.style, artistMetric: state.artistMetric, attendance: state.attendance, height });
  syncInline();
  updateMetricEdit();
  svg.setAttribute('aria-label', describePage(state.page, state.locale, state.style, state.artistMetric, state.attendance));
};

const rebase = () => {
  state.base = performance.now() - state.local * 1000;
  startMusic();
  scheduleEffects();
  syncControls();
  render();
};

const goTo = (index, local) => {
  refreshPlaces();
  refreshStandout(state.attendance);
  state.page = clamp(index, 0, PAGES.length - 1);
  state.local = local ?? (reducedMotion.matches ? settledTime() : 0);
  state.paused = reducedMotion.matches;
  $('#status').textContent = '';
  rebase();
};

const navigate = (direction) => {
  if (!state.started || modalOpen()) return;
  if (direction > 0 && state.page === PAGES.length - 1) return;
  if (direction < 0 && !reducedMotion.matches && state.local > 1.8) goTo(state.page);
  else goTo(state.page + direction);
};

const setModalInert = (activeDialog) => {
  for (const el of [...$('#device').children]) {
    el.inert = Boolean(activeDialog) && el !== activeDialog;
  }
};

const openPicker = (open, metricOnly = false) => {
  if (open) state.metricOnly = metricOnly;
  if (open) state.paused = true;
  state.picker = open;
  const dialog = $('#picker');
  dialog.dataset.metric = String(state.metricOnly);
  dialog.hidden = !open;
  setModalInert(open ? dialog : null);
  if (open) {
    const L = state.locale;
    $('#picker-title').textContent = state.metricOnly ? (L === 'ja' ? 'ランキングの並び順' : 'Rank artists by') : UI[L].pickerTitle;
    syncMetricPicker();
    const list = $('#picker-list');
    list.hidden = state.metricOnly;
    list.replaceChildren(...Object.entries(STYLES).map(([key, opt]) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.style = key;
      btn.setAttribute('aria-pressed', String(key === state.style));
      const stat = `${opt[L].stat ?? opt.value}${opt[L].stat || L === 'ja' ? '' : ' '}${opt[L].unit}`;
      const bEl = document.createElement('b');
      bEl.textContent = `${opt[L].label ? `${opt[L].label}: ` : ''}${stat}`;
      const sEl = document.createElement('span');
      sEl.textContent = opt[L].detail.join(' ');
      btn.append(bEl, sEl);
      btn.addEventListener('click', () => {
        state.style = key;
        openPicker(false);
        $('#status').textContent = factSentence(state.locale, state.style);
      });
      li.append(btn);
      return li;
    }));
    const active = state.metricOnly ? $(`#metric-${state.artistMetric}`) : list.querySelector('button[aria-pressed="true"]') || $('#picker-close');
    active.focus();
  } else $(state.metricOnly ? '#metric-edit' : '#change').focus();
  rebase();
};

const openSheet = (open) => {
  if (open) state.paused = true;
  state.sheet = open;
  const dialog = $('#sheet');
  dialog.hidden = !open;
  setModalInert(open ? dialog : null);
  if (open) {
    const ids = FACTS.records[current().id];
    const locations = current().id === 'places' && FACTS.places ? placeList().all : null;
    $('#sheet-title').textContent = locations ? (state.locale === 'ja' ? `開催地 ${locations.length}か所` : `${locations.length} locations`) : UI[state.locale].heading(ids.length);
    $('#list').innerHTML = locations ? locations.map((place) => {
      const name = FACTS.places.countries.includes(place) ? countryName(place.name, state.locale) : state.locale === 'en' ? PREFECTURES[place.name] ?? place.name : place.name;
      return `<li><b>${escapeXml(name)}</b><span>${place.dates}${state.locale === 'ja' ? '日' : ' active dates'}</span></li>`;
    }).join('') : ids.map((id) => {
      const [date, name, venue] = EVENTS[id];
      return `<li><a href="https://www.eventernote.com/events/${encodeURIComponent(id)}" target="_blank" rel="noreferrer"><b>${dayText(date, state.locale)}</b> ${escapeXml(name)}</a><span>${escapeXml(venue)}</span></li>`;
    }).join('');
    $('#close').focus();
  } else $('#records').focus();
  rebase();
};

const keepsakeBlob = async () => {
  if (current().id !== 'keep') {
    state.paused = true;
    state.local = settledTime();
    rebase();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return requestPageBlob();
  }
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(keepsakeDocument(state.locale, state.style, state.artistMetric, state.attendance))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('empty image');
  return blob;
};

const fileName = () => `eventernote-${FACTS.year}-${current().id === 'keep' ? state.style || 'event' : current().id}${FACTS.favoritesOnly ? '-favorites' : ''}-${state.locale}.png`;

const downloadTicket = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const message = UI[state.locale].saved;
  $('#status').textContent = message;
  setTimeout(() => { if ($('#status').textContent === message) $('#status').textContent = ''; }, 2400);
};

const save = async () => {
  const name = fileName();
  try {
    downloadTicket(await keepsakeBlob(), name);
  } catch {
    $('#status').textContent = UI[state.locale].failed;
  }
};

const share = async () => {
  const name = fileName();
  state.paused = true;
  rebase();
  try {
    const file = new File([await keepsakeBlob()], name, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) {
      downloadTicket(file, name);
      return;
    }
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name !== 'AbortError') $('#status').textContent = UI[state.locale].shareFailed;
  }
};

const start = async () => {
  if (!state.ready || !FACTS.events || state.started) return;
  $('#start').disabled = true;
  label('#start', UI[state.locale].loading);
  await unlockSound();
  refreshPlaces();
  refreshPages();
  state.started = true;
  goTo(state.page);
  $('#next').focus({ preventScroll: true });
  rebase();
};

const bindZone = (zone) => {
  let timer = 0;
  let down = false;
  const release = (tap) => {
    if (!down) return;
    down = false;
    clearTimeout(timer);
    if (state.holding) {
      state.holding = false;
      rebase();
    } else if (tap) navigate(Number(zone.dataset.direction));
  };
  zone.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || modalOpen()) return;
    down = true;
    timer = setTimeout(() => {
      state.holding = true;
      stopMusic();
      stopEffects();
    }, HOLD_MS);
  });
  zone.addEventListener('pointerup', () => release(true));
  zone.addEventListener('pointercancel', () => release(false));
  zone.addEventListener('pointerleave', () => release(false));
  zone.addEventListener('click', (event) => event.detail === 0 && navigate(Number(zone.dataset.direction)));
  zone.addEventListener('contextmenu', (event) => event.preventDefault());
};

const tick = (now) => {
  const stalled = now - state.last > STALL_MS;
  state.last = now;
  if (running() && stalled) rebase();
  if (running()) {
    const page = current();
    state.local = Math.max(0, (now - state.base) / 1000);
    if (state.page < PAGES.length - 1 && !page.wait && state.local >= page.duration) {
      state.page += 1;
      refreshPlaces();
      refreshStandout(state.attendance);
      state.local = 0;
      state.base = now;
      scheduleDuck();
      scheduleEffects();
      syncControls();
    }
    render();
  }
  requestAnimationFrame(tick);
};

bindZone($('#prev'));
bindZone($('#next'));
$('#metric-edit').addEventListener('click', () => openPicker(true, true));
window.addEventListener('resize', () => { state.key = ''; render(); });
$('#about').addEventListener('click', () => openAbout(true));
$('#about-close').addEventListener('click', () => openAbout(false));
$('#switch-user').addEventListener('click', () => window.parent.postMessage({ type: 'recap:reset', clear: true }, location.origin));
$('#change').addEventListener('click', () => openPicker(true));
$('#picker-close').addEventListener('click', () => openPicker(false));
$('#metric-count').addEventListener('click', () => {
  state.artistMetric = 'count';
  openPicker(false);
});
$('#metric-rate').addEventListener('click', () => {
  state.artistMetric = 'rate';
  openPicker(false);
});
$('#locale').addEventListener('click', () => {
  state.locale = state.locale === 'ja' ? 'en' : 'ja';
  window.parent.postMessage({ type: 'recap:locale', locale: state.locale }, location.origin);
  syncControls();
  render();
});
$('#mute').addEventListener('click', toggleSound);
$('#start').addEventListener('click', start);
$('#records').addEventListener('click', () => openSheet(true));
$('#resume').addEventListener('click', () => {
  state.paused = false;
  rebase();
});
$('#close').addEventListener('click', () => openSheet(false));
$('#save').addEventListener('click', save);
$('#share').addEventListener('click', share);
$('#replay').addEventListener('click', () => window.parent.postMessage({ type: 'recap:reset', clear: false }, location.origin));
$('#inline-records').addEventListener('scroll', onInlineScroll, { passive: true });
for (const event of ['pointerdown', 'wheel', 'focusin']) $('#inline-records').addEventListener(event, pauseBrowsing, { passive: true });
const onZone = (event) => event.key === ' ' && !modalOpen() && event.target.matches?.('#prev, #next');

document.addEventListener('keydown', (event) => {
  if (onZone(event)) event.preventDefault();
  if (!state.started || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (modalOpen()) {
    const dialog = state.sheet ? $('#sheet') : state.about ? $('#about-sheet') : $('#picker');
    if (event.key === 'Escape') {
      if (state.sheet) openSheet(false);
      else if (state.about) openAbout(false);
      else openPicker(false);
    } else if (event.key === 'Tab') {
      const items = [...dialog.querySelectorAll('button, a[href]')].filter((item) => !item.disabled && item.getClientRects().length);
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (event.key === 'ArrowRight') navigate(1);
  else if (event.key === 'ArrowLeft') navigate(-1);
  else if (event.key === 'p' || (event.key === ' ' && (event.target === document.body || onZone(event)))) {
    event.preventDefault();
    state.paused = !state.paused;
    rebase();
  }
});
document.addEventListener('keyup', (event) => {
  if (onZone(event)) event.preventDefault();
});
document.addEventListener('visibilitychange', rebase);
reducedMotion.addEventListener('change', () => {
  if (modalOpen()) state.paused = reducedMotion.matches;
  else goTo(state.page);
});

window.duration = TOTAL;
window.pages = PAGES.map(({ id, start, duration }) => ({ id, start, duration }));
window.setLocale = (locale) => {
  state.locale = locale === 'en' ? 'en' : 'ja';
  syncControls();
  render();
};
window.setStyle = (style) => {
  if (style in STYLES) state.style = style;
  syncControls();
  render();
};
window.setTheme = (theme) => {
  state.theme = theme in PALETTES ? theme : 'eventernote';
  applyPalette(state.theme);
  state.key = '';
  syncControls();
  render();
};
window.setArtistMetric = (metric) => {
  state.artistMetric = metric === 'rate' ? 'rate' : 'count';
  if (state.picker) syncMetricPicker();
  render();
};
window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== window.parent) return;
  if (event.data?.type === 'recap:context') {
    aboutContext = event.data;
    syncAbout();
  } else if (event.data?.type === 'recap:attendance') {
    state.attendance = event.data.attendance;
    syncMetricPicker();
    if (state.artistMetric === 'rate' && current().id === 'keep' && !modalOpen()) render();
  } else if (event.data?.type === 'recap:places') {
    LOG.places = event.data.places;
    if (!state.started) {
      refreshPlaces();
      refreshPages();
      refreshStandout(state.attendance);
      state.key = '';
      syncControls();
      render();
    }
  }
});
window.setCapture = (on = true) => {
  if (on) document.body.dataset.capture = 'on';
  else delete document.body.dataset.capture;
};
window.seekPage = (page, seconds) => {
  refreshPlaces();
  refreshStandout(state.attendance);
  const index = typeof page === 'string' ? PAGES.findIndex((p) => p.id === page) : page;
  Object.assign(state, { page: clamp(index, 0, PAGES.length - 1), paused: true, holding: false, sheet: false, about: false, picker: false, muted: true, started: true });
  state.local = clamp(seconds ?? settledTime(), 0, current().duration);
  $('#about-sheet').hidden = true;
  $('#sheet').hidden = true;
  $('#picker').hidden = true;
  setModalInert(null);
  rebase();
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve({ page: current().id, index: state.page, seconds: state.local, locale: state.locale, style: state.style }))));
};
window.seek = (seconds) => {
  const t = clamp(seconds, 0, TOTAL);
  const page = pageAt(t);
  return window.seekPage(page.index, t - page.start);
};
window.snapshot = () => ({ page: current().id, index: state.page, local: state.local, started: state.started, ready: state.ready, running: running(), paused: state.paused });
window.play = () => {
  state.paused = false;
  rebase();
};

const params = new URLSearchParams(location.hash.slice(1));
if (INITIAL.locale === 'ja' || INITIAL.locale === 'en') state.locale = INITIAL.locale;
else if (params.has('lang')) state.locale = params.get('lang') === 'en' ? 'en' : 'ja';
if (INITIAL.theme in PALETTES) state.theme = INITIAL.theme;
else if (params.has('theme') && params.get('theme') in PALETTES) state.theme = params.get('theme');
applyPalette(state.theme);
if (params.get('style') in STYLES) state.style = params.get('style');
if (params.has('capture')) window.setCapture();
if (params.has('page')) goTo(Number(params.get('page')) - 1);
else goTo(0);
requestAnimationFrame(tick);
window.ready = Promise.all([document.fonts.ready, document.readyState === 'complete' ? null : new Promise((resolve) => addEventListener('load', resolve, { once: true }))]).then(() => {
  state.ready = true;
  state.key = '';
  syncControls();
  render();
  window.parent.postMessage({ type: 'recap:loaded' }, location.origin);
});
