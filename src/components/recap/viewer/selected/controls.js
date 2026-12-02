let aboutContext = {};
const ICONS = {
  'switch-user': '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2m1-14 4 4-4 4m4-4h-7"/>',
  dashboard: '<path d="M4 20V10m8 10V4m8 16v-7"/>',
  share: '<path d="M12 16V3m-5 5 5-5 5 5M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/>',
  replay: '<path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.01"/>'
};
const iconLabel = (id, text) => {
  const button = $(`#${id}`);
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id]}</svg><span>${escapeXml(text)}</span>`;
  button.setAttribute('aria-label', text);
};
const pauseModal = open => {
  if (open && !modalOpen()) state.modalPaused = state.paused;
  state.paused = open ? true : state.modalPaused ?? false;
};
const openAbout = (open) => {
  pauseModal(open);
  state.about = open;
  const dialog = $('#about-sheet');
  dialog.hidden = !open;
  setModalInert(open ? dialog : null);
  if (open) $('#about-close').focus();
  else $('#about').focus();
  rebase();
};
const syncAbout = () => {
  const ja = state.locale === 'ja';
  $('#about-title').textContent = ja ? 'イベノまとめについて' : 'About イベノまとめ';
  $('#about-close').textContent = UI[state.locale].close;
  $('#music-license').textContent = ja ? '利用規約' : 'License';
  $('#about-warnings').replaceChildren(...['places', 'comparison'].filter(key => aboutContext[`${key}Failed`]).map(key => {
    const p = document.createElement('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = ja ? (key === 'places' ? '開催地の取得を再試行' : '前年との比較を再試行') : (key === 'places' ? 'Retry locations' : 'Retry last year');
    button.addEventListener('click', () => window.parent.postMessage({ type: `recap:retry-${key}` }, location.origin));
    p.append(button);
    return p;
  }));
  if (aboutContext.excludedCount) {
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.textContent = ja ? `除外した${aboutContext.excludedCount}件を戻す` : `Restore ${aboutContext.excludedCount} excluded events`;
    restore.addEventListener('click', () => window.parent.postMessage({ type: 'recap:restore' }, location.origin));
    $('#about-warnings').append(restore);
  }
  $('#about-period').textContent = `${FACTS.year}-01-01 – ${LOG.cutoffDate ?? `${FACTS.year}-12-31`} (JST)`;
  iconLabel('dashboard', ja ? '他の統計' : 'View other stats');
  $('#dashboard').href = `/?user=${encodeURIComponent(FACTS.handle)}&lang=${state.locale}`;
};

const syncChromeTargets = () => {
  const matrix = $('#chrome-stage').getScreenCTM();
  if (!matrix) return;
  const box = $('#device').getBoundingClientRect();
  const actions = $('#keepbar');
  const final = current().id === 'keep';
  const parent = final ? $('#story') : $('#device');
  const before = final ? $('#browsebar') : $('#metric-edit');
  if (actions.parentElement !== parent) parent.insertBefore(actions, before);
  actions.style.top = '';
  actions.style.bottom = final ? '' : '0';
  for (const [id, x] of Object.entries({ resume: 234, locale: 284, mute: 332 })) {
    const button = $(`#${id}`);
    Object.assign(button.style, { left: `${matrix.e + x * matrix.a - box.left - 22}px`, right: 'auto', top: `${matrix.f + 29 * matrix.d - box.top - 22}px`, width: '44px' });
  }
};
