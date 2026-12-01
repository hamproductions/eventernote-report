const syncMetricPicker = () => {
  const bar = $('#metric-bar');
  const statusEl = $('#metric-status');
  if (!state.picker || !state.metricOnly || !FACTS.top.artists.rows.length) {
    bar.hidden = true;
    statusEl.hidden = true;
    return;
  }
  const ja = state.locale === 'ja';
  bar.hidden = false;
  const countBtn = $('#metric-count');
  const rateBtn = $('#metric-rate');
  bar.setAttribute('aria-label', ja ? '出演者ランキングの集計方法' : 'Artist ranking metric');
  countBtn.textContent = ja ? 'イベント数' : 'Event count';
  rateBtn.textContent = ja ? '参戦率' : 'Attendance rate';
  countBtn.setAttribute('aria-pressed', String(state.artistMetric === 'count'));
  rateBtn.setAttribute('aria-pressed', String(state.artistMetric === 'rate'));
  const att = state.attendance;
  rateBtn.disabled = !att?.rows?.length || att.status === 'loading';
  if (state.artistMetric === 'rate' || !att || att.status !== 'ready' || att.failed || !att.rows.length) {
    statusEl.hidden = false;
    if (!att || att.status === 'idle' || att.status === 'loading') {
      const done = (att?.loaded ?? 0) + (att?.failed ?? 0);
      const tot = att?.total ?? (FACTS.favorites.length || FACTS.top.artists.rows.length);
      statusEl.textContent = ja ? `参戦率を集計中… (${done}/${tot})` : `Checking attendance rates… (${done}/${tot})`;
    } else if (att.status === 'error') {
      statusEl.textContent = ja ? '参戦率を取得できませんでした。' : 'Could not load attendance rates.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = ja ? '再試行' : 'Retry';
      btn.addEventListener('click', () => window.parent.postMessage({ type: 'recap:retry-attendance' }, location.origin));
      statusEl.append(btn);
    } else if (att.failed > 0) {
      statusEl.textContent = ja ? `${att.loaded}/${att.total}組を集計（${att.failed}組取得不可）` : `Checked ${att.loaded}/${att.total} artists (${att.failed} unavailable)`;
    } else {
      statusEl.hidden = Boolean(att.rows.length);
      if (!att.rows.length) statusEl.textContent = ja ? '対象期間の出演イベントがありません。' : 'No artist events in this period.';
    }
    if (att?.failed > 0 && att.status !== 'loading' && att.status !== 'error') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = ja ? '再試行' : 'Retry';
      btn.addEventListener('click', () => window.parent.postMessage({ type: 'recap:retry-attendance' }, location.origin));
      statusEl.append(btn);
    }
  } else {
    statusEl.hidden = true;
  }
};

const updateMetricEdit = () => {
  syncChromeTargets();
  updateStatEdit();
  const edit = $('#metric-edit');
  const marker = $('[data-artist-header]');
  edit.hidden = current().id !== 'keep' || !marker;
  if (edit.hidden) return;
  const box = marker.getBoundingClientRect();
  const device = $('#device').getBoundingClientRect();
  edit.style.left = `${box.right - device.left - 38}px`;
  edit.style.top = `${box.top - device.top + box.height / 2 - 22}px`;
  edit.setAttribute('aria-label', state.locale === 'ja' ? 'イベント数・参戦率を切り替える' : 'Choose event count or attendance rate');
  edit.title = edit.getAttribute('aria-label');
};

const updateStatEdit = () => {
  const edit = $('#change');
  const marker = $('[data-stat-box]');
  edit.hidden = current().id !== 'keep' || !marker || Object.keys(STYLES).length < 2;
  if (edit.hidden) return;
  const box = marker.getBoundingClientRect();
  const device = $('#device').getBoundingClientRect();
  edit.style.left = `${box.right - device.left - 36}px`;
  edit.style.top = `${box.top - device.top - 4}px`;
};
