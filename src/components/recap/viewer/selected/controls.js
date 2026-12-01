let aboutContext = {};
const ICONS = {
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
const openAbout = (open) => {
  if (open) state.paused = true;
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
  $('#about-title').textContent = ja ? 'このまとめについて' : 'About this recap';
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
  $('#about-period').textContent = `${FACTS.year}-01-01 — ${LOG.cutoffDate ?? `${FACTS.year}-12-31`} (JST)`;
  $('#dashboard').textContent = ja ? 'ダッシュボード' : 'Dashboard';
  $('#dashboard').href = `/?user=${encodeURIComponent(FACTS.handle)}`;
  $('#switch-user').textContent = ja ? 'IDを変更' : 'Change ID';
};
