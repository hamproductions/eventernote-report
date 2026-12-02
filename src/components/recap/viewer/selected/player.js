const HOLD_MS = 220;
const stored = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const remember = (key, value) => {
  try { localStorage.setItem(key, value); } catch { return; }
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const state = { page: 0, local: 0, elapsed: 0, timerBase: 0, browsing: false, scrollFrom: 0, scrollAt: 0, locale: 'ja', theme: 'eventernote', style: DEFAULT_STYLE, artistMetric: 'count', ticketColumnMetric: 'venues', ticketTotalMetric: 'events', attendance: null, muted: stored('recap-muted') === 'true', started: false, ready: false, paused: reducedMotion.matches, userPaused: false, last: 0, holding: false, sheet: false, about: false, picker: false, crop: false, metricOnly: false, base: 0, key: '' };
const $ = (selector) => document.querySelector(selector);

const UI = {
  ja: { records: '一覧を見る', recordsAria: (n) => `イベント一覧を見る（${n}件）`, pause: '一時停止', resume: '再開', close: '閉じる', about: '情報', save: '保存', share: 'シェア', replay: '最初から', saved: '画像を保存しました。', failed: '画像を作れませんでした。もう一度お試しください。', audio: '音声を再生できません。ミュートで続けます。', shareFailed: '共有できませんでした。画像を保存してください。', heading: (n) => `このページのイベント ${n}件`, pickerTitle: 'チケットに載せる記録を選ぶ', change: '載せる記録', title: `イベノまとめ ${FACTS.year}`, lead: ['イベノまとめ'], start: 'はじめる', loading: '読み込み中', none: 'この年のイベントがありません', credits: '出典・音源', source: (n) => `公開イベノ登録 ${n}件。登録は来場の記録ではありません。`, music: '音楽：魔王魂「シャイニングスター」カラオケ版（森田交一）。効果音：Kenney（CC0）。', switch: 'Switch to English', previous: '前のページ', next: '次のページ', sound: '音声' },
  en: { records: 'Events', recordsAria: (n) => `Browse ${n} source ${plural(n, 'event', 'events')}`, pause: 'Pause', resume: 'Resume', close: 'Close', about: 'About', save: 'Save', share: 'Share', replay: 'Start over', saved: 'Image saved.', failed: 'Could not create the image. Try again.', audio: 'Audio could not play. Continuing muted.', shareFailed: 'Sharing failed. Save the image instead.', heading: (n) => `${n} source ${plural(n, 'event', 'events')}`, pickerTitle: 'Pick a stat for your ticket', change: 'Ticket stat', title: `イベノまとめ ${FACTS.year}`, lead: ['イベノまとめ'], start: 'Start', loading: 'Loading', none: 'No events logged this year', credits: 'Sources and audio', source: (n) => `${n} public Eventernote ${plural(n, 'entry', 'entries')}. Entries are not attendance records.`, music: 'Music: Shining Star instrumental by Koichi Morita / Maou Damashii. Sound effects: Kenney, CC0.', switch: '日本語に切り替える', previous: 'Previous page', next: 'Next page', sound: 'Sound' }
};

const current = () => PAGES[state.page];
const settledTime = () => Math.min(current().duration - 0.05, timeAt(current().marks.settled + 2));
const modalOpen = () => state.sheet || state.picker || state.about || state.crop;
const running = () => state.started && !state.paused && !state.userPaused && !state.holding && !modalOpen() && !document.hidden;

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
  syncTraitDetails();
  $('#source').textContent = t.source(FACTS.events);
  $('#music').textContent = t.music;
  $('#year').textContent = FACTS.year;
  $('#landing-user').textContent = FACTS.handle;
  $('#landing').hidden = state.started;
  $('#lead').replaceChildren(...t.lead.map((line) => Object.assign(document.createElement('span'), { textContent: line })));
  $('#start').disabled = !state.ready || !FACTS.events;
  label('#start', !state.ready ? t.loading : FACTS.events ? t.start : t.none);
  device.lang = state.locale;
  device.dataset.page = id;
  device.dataset.paused = String(state.paused);
  $('#records').hidden = true;
  $('#ties').hidden = !state.started || !tiedGroups().length;
  $('#ties').textContent = state.locale === 'ja' ? `同率の記録を見る (${tiedGroups().length})` : `View tied records (${tiedGroups().length})`;
  if (recIds?.length) {
    const recBtn = $('#records');
    recBtn.textContent = locationCount ? (state.locale === 'ja' ? '開催地一覧' : 'Places') : t.records;
    recBtn.dataset.count = String(locationCount || recIds.length);
    recBtn.setAttribute('aria-label', locationCount ? (state.locale === 'ja' ? `開催地${locationCount}か所を見る` : `Browse ${locationCount} locations`) : t.recordsAria(recIds.length));
  }
  const isPaused = state.paused || state.userPaused;
  const resumeBtn = $('#resume');
  resumeBtn.hidden = !state.started || modalOpen() || Boolean(wait);
  const playbackLabel = isPaused ? t.resume : t.pause;
  resumeBtn.setAttribute('aria-label', playbackLabel);
  resumeBtn.title = playbackLabel;
  resumeBtn.setAttribute('aria-pressed', String(isPaused));
  resumeBtn.innerHTML = isPaused
    ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  for (const id of ['share', 'share-x', 'save', 'replay', 'about']) iconLabel(id, id === 'share-x' ? (state.locale === 'ja' ? 'Xに投稿' : 'Post') : t[id]);
  $('#share-x').setAttribute('aria-label', state.locale === 'ja' ? 'Xに投稿' : 'Post on X');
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
  const svg = $('#stage');
  const available = ($('#device').clientHeight - (current().id === 'keep' ? 0 : $('#keepbar').getBoundingClientRect().height)) / svg.clientWidth * W - (CHROME.height - 48);
  const layout = fitSceneLayout(sceneLayout(current().id, state.locale), available - (current().id === 'keep' ? 0 : 44 * W / svg.clientWidth));
  const responsive = ['keep', 'intro', 'style', 'favoriteSplit'].includes(current().id);
  const detailHeight = ((current().id === 'style' ? 60 : 0) + (current().id === 'keep' ? 0 : 44)) * W / svg.clientWidth;
  const height = current().id === 'keep' ? 58 + KEEP.h * .9444 : responsive || current().id === 'artist' ? Math.max(560, available - detailHeight) : layout.bottom + 8;
  const progress = $('#chrome-stage').children[state.page * 2 + 2];
  if (progress) progress.setAttribute('width', chromeSegmentWidth() * clamp(state.elapsed / storyDuration()));
  const key = `${height}|${state.page}|${frame}|${state.locale}|${state.theme}|${state.style}|${state.artistMetric}|${state.ticketColumnMetric}|${state.ticketTotalMetric}|${JSON.stringify(state.attendance)}|${state.muted}`;
  if (key === state.key) return;
  state.key = key;
  svg.setAttribute('viewBox', `0 0 360 ${height}`);
  svg.style.height = `${height * svg.clientWidth / W}px`;
  $('#chrome-stage').innerHTML = chrome(state.page, state.elapsed / storyDuration(), state.locale, state.muted, CHROME.height);
  svg.innerHTML = '<g id="scene-art">' + renderPage(state.page, frame, { locale: state.locale, muted: state.muted, style: state.style, artistMetric: state.artistMetric, attendance: state.attendance, height, layout }) + '</g>';
  syncDataTargets(layout, height);
  syncSceneScroll();
  syncChromeTargets();
  updateMetricEdit();
  svg.setAttribute('aria-label', describePage(state.page, state.locale, state.style, state.artistMetric, state.attendance));
};

const rebase = () => {
  state.base = performance.now() - state.local * 1000;
  state.timerBase = performance.now() - state.elapsed * 1000;
  startMusic();
  scheduleEffects();
  syncControls();
  render();
};

const goTo = (index, local) => {
  refreshPlaces();
  refreshStandout(state.attendance);
  state.page = clamp(index, 0, PAGES.length - 1);
  $('#story').dataset.scene = '';
  state.key = '';
  state.local = local ?? (reducedMotion.matches ? settledTime() : 0);
  state.elapsed = state.local; state.browsing = false; state.scrollFrom = 0; state.scrollAt = 0;
  state.paused = reducedMotion.matches || state.userPaused;
  $('#status').textContent = '';
  rebase();
};

const navigate = (direction) => {
  if (!state.started || modalOpen()) return;
  if (direction > 0 && state.page === PAGES.length - 1) return;
  goTo(state.page + direction);
};

const setModalInert = (activeDialog) => {
  for (const el of [...$('#device').children]) {
    el.inert = Boolean(activeDialog) && el !== activeDialog;
  }
};

const openPicker = (open, metricOnly = false) => {
  if (open) state.metricOnly = metricOnly;
  pauseModal(open);
  state.picker = open;
  const dialog = $('#picker');
  dialog.dataset.metric = String(Boolean(state.metricOnly));
  dialog.hidden = !open;
  setModalInert(open ? dialog : null);
  if (open) {
    const L = state.locale;
    const titles = {
      artist: L === 'ja' ? '出演者ランキングの集計方法' : 'Rank artists by',
      column: L === 'ja' ? '右側のランキング指標' : 'Choose the right ranking',
      total: L === 'ja' ? '合計欄の指標' : 'Choose the ticket total'
    };
    $('#picker-title').textContent = state.metricOnly ? titles[state.metricOnly] : UI[L].pickerTitle;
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
        $('#status').textContent = '';
      });
      li.append(btn);
      return li;
    }));
    const active = state.metricOnly ? $('#metric-bar').querySelector('button[aria-pressed="true"]') || $('#picker-close') : list.querySelector('button[aria-pressed="true"]') || $('#picker-close');
    active.focus();
  } else $(({ artist: '#metric-edit', column: '#column-edit', total: '#total-edit' })[state.metricOnly] ?? '#change').focus();
  rebase();
};

const keepsakeBlob = async () => {
  const ticket = current().id === 'keep';
  const layout = sceneLayout(current().id, state.locale), sceneHeight = Math.max(640, layout.bottom + 24), width = ticket ? 1080 : Math.max(1, Math.min(1080, Math.floor(Math.sqrt(16000000 * W / sceneHeight)), Math.floor(16000 * W / sceneHeight))), height = ticket ? 1350 : Math.floor(sceneHeight * width / W);
  const document = ticket ? keepsakeDocument(state.locale, state.style, state.artistMetric, state.attendance, state.ticketColumnMetric, state.ticketTotalMetric) : `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 360 ${sceneHeight}">${renderPage(state.page, settledTime(), { locale: state.locale, muted: true, style: state.style, artistMetric: state.artistMetric, attendance: state.attendance, height: sceneHeight, layout })}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(document)}`;
  await image.decode();
  const canvas = window.document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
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

const share = async () => {
  const name = fileName();
  const paused = state.paused;
  state.paused = true;
  rebase();
  try {
    const file = new File([await keepsakeBlob()], name, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) {
      if (current().id === 'keep') downloadTicket(file, name);
      else await openCropper(file, name, paused);
      return;
    }
    await navigator.share({ files: [file], text: `${UI[state.locale].title} #イベノまとめ` });
  } catch (error) {
    if (error.name !== 'AbortError') $('#status').textContent = UI[state.locale].shareFailed;
  } finally {
    state.paused = paused;
    rebase();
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

const togglePlayback = () => {
  const resume = state.paused || state.userPaused;
  state.paused = !resume;
  state.userPaused = !resume;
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
      stopEffects();
      scheduleDuck();
    }, HOLD_MS);
  });
  zone.addEventListener('pointerup', () => release(true));
  zone.addEventListener('pointercancel', () => release(false));
  zone.addEventListener('pointerleave', () => release(false));
  zone.addEventListener('click', (event) => event.detail === 0 && navigate(Number(zone.dataset.direction)));
  zone.addEventListener('contextmenu', (event) => event.preventDefault());
};

const tick = (now) => {
  state.last = now;
  if (running()) {
    if (state.browsing) {
      state.base = now - state.local * 1000;
      state.timerBase = now - state.elapsed * 1000;
    }
    else {
      state.local = Math.min(settledTime(), Math.max(0, (now - state.base) / 1000));
      state.elapsed = Math.max(0, (now - state.timerBase) / 1000);
      autoScrollStory();
      if (!current().wait && state.elapsed >= storyDuration() && state.page < PAGES.length - 1) goTo(state.page + 1);
    }
    render();
  }
  requestAnimationFrame(tick);
};

bindZone($('#prev'));
bindZone($('#next'));
$('#metric-edit').addEventListener('click', () => openPicker(true, 'artist'));
$('#column-edit').addEventListener('click', () => openPicker(true, 'column'));
$('#total-edit').addEventListener('click', () => openPicker(true, 'total'));
window.addEventListener('resize', () => { state.key = ''; render(); });
$('#about').addEventListener('click', () => openAbout(true));
$('#about-close').addEventListener('click', () => openAbout(false));
$('#change').addEventListener('click', () => openPicker(true));
$('#picker-close').addEventListener('click', () => openPicker(false));
$('#metric-bar').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-metric-value]');
  if (!button || button.disabled) return;
  const metric = button.dataset.metricValue;
  if (state.metricOnly === 'artist') state.artistMetric = metric;
  else if (state.metricOnly === 'column') state.ticketColumnMetric = metric;
  else if (state.metricOnly === 'total') state.ticketTotalMetric = metric;
  state.key = '';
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
$('#ties').addEventListener('click', () => openSheet(true, true));
$('#resume').addEventListener('click', togglePlayback);
$('#close').addEventListener('click', () => openSheet(false));
$('#save').addEventListener('click', save);
$('#share').addEventListener('click', share);
$('#replay').addEventListener('click', () => window.parent.postMessage({ type: 'recap:reset', clear: false }, location.origin));
$('#story').addEventListener('scroll', onStoryScroll, { passive: true });
bindStoryNavigation();
bindDataTargets();
const onZone = (event) => event.key === ' ' && !modalOpen() && event.target.matches?.('#prev, #next');

document.addEventListener('keydown', (event) => {
  if (onZone(event)) event.preventDefault();
  if (!state.started || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (modalOpen()) {
    const dialog = state.crop ? $('#cropper') : state.sheet ? $('#sheet') : state.about ? $('#about-sheet') : $('#picker');
    if (event.key === 'Escape') {
      if (state.crop) closeCropper();
      else if (state.sheet) openSheet(false);
      else if (state.about) openAbout(false);
      else openPicker(false);
    } else if (event.key === 'Tab') {
      const items = [...dialog.querySelectorAll('button, a[href], summary, [tabindex="0"]')].filter((item) => !item.disabled && item.checkVisibility());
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
    togglePlayback();
  }
});
document.addEventListener('keyup', (event) => {
  if (onZone(event)) event.preventDefault();
});
document.addEventListener('visibilitychange', rebase);
reducedMotion.addEventListener('change', () => {
  if (modalOpen()) state.paused = reducedMotion.matches || state.userPaused;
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
window.setTicketColumnMetric = (metric) => {
  state.ticketColumnMetric = metric === 'prefectures' && FACTS.places?.prefectures.length ? 'prefectures' : 'venues';
  state.key = '';
  render();
};
window.setTicketTotalMetric = (metric) => {
  state.ticketTotalMetric = metric in ticketTotalMetrics() ? metric : 'events';
  state.key = '';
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
  Object.assign(state, { page: clamp(index, 0, PAGES.length - 1), paused: true, holding: false, sheet: false, about: false, picker: false, crop: false, muted: true, started: true });
  $('#story').dataset.scene = '';
  state.key = '';
  state.local = clamp(seconds ?? settledTime(), 0, current().duration);
  state.elapsed = state.local; state.browsing = false; state.scrollFrom = 0; state.scrollAt = 0;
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
window.snapshot = () => ({ page: current().id, index: state.page, local: state.local, started: state.started, ready: state.ready, running: running(), paused: state.paused, browsing: state.browsing, elapsed: state.elapsed });
window.play = () => {
  state.paused = false;
  state.userPaused = false;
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
