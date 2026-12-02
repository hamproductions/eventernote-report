const syncMetricPicker = () => {
  const bar = $('#metric-bar');
  const statusEl = $('#metric-status');
  const ja = state.locale === 'ja';
  const mode = state.metricOnly;
  const att = state.attendance;
  const artistOptions = [
    { value: 'count', label: ja ? 'イベント数' : 'Event count' },
    { value: 'rate', label: ja ? '参戦率' : 'Attendance rate', disabled: !att?.rows?.length || att.status === 'loading' }
  ];
  const columnOptions = [
    { value: 'venues', label: ja ? '会場 / 日数' : 'Venues / days' },
    ...(FACTS.places?.prefectures.length ? [{ value: 'prefectures', label: ja ? '都道府県 / 日数' : 'Prefectures / days' }] : [])
  ];
  const totalOptions = Object.entries(ticketTotalMetrics()).map(([value, metric]) => ({ value, label: `${metric.title[state.locale]} · ${metric.value}${ja ? metric.unit.ja : ` ${metric.unit.en}`}` }));
  const options = mode === 'artist' ? artistOptions : mode === 'column' ? columnOptions : mode === 'total' ? totalOptions : [];
  bar.hidden = !state.picker || !mode || !options.length;
  statusEl.hidden = true;
  statusEl.replaceChildren();
  if (bar.hidden) return;
  bar.setAttribute('aria-label', mode === 'artist'
    ? ja ? '出演者ランキングの集計方法' : 'Artist ranking metric'
    : mode === 'column'
      ? ja ? '右側のランキング指標' : 'Right ranking metric'
      : ja ? '合計欄の指標' : 'Total metric');
  bar.replaceChildren(...options.map(({ value, label: text, disabled }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.metricValue = value;
    button.id = mode === 'artist' ? `metric-${value}` : '';
    button.textContent = text;
    button.disabled = Boolean(disabled);
    button.setAttribute('aria-pressed', String(value === (mode === 'artist' ? state.artistMetric : mode === 'column' ? state.ticketColumnMetric : state.ticketTotalMetric)));
    return button;
  }));
  if (mode !== 'artist') return;
  if (state.artistMetric === 'rate' || !att || att.status !== 'ready' || att.failed || !att.rows.length) {
    if (!att || att.status === 'idle' || att.status === 'loading') {
      const done = (att?.loaded ?? 0) + (att?.failed ?? 0);
      const total = att?.total ?? (FACTS.favorites.length || FACTS.top.artists.rows.length);
      statusEl.textContent = ja ? `参戦率を集計中… (${done}/${total})` : `Checking attendance rates… (${done}/${total})`;
    } else if (att.status === 'error') {
      statusEl.textContent = ja ? '参戦率を取得できませんでした。' : 'Could not load attendance rates.';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = ja ? '再試行' : 'Retry';
      button.addEventListener('click', () => window.parent.postMessage({ type: 'recap:retry-attendance' }, location.origin));
      statusEl.append(button);
    } else if (att.failed > 0) {
      statusEl.textContent = ja ? `${att.loaded}/${att.total}組を集計（${att.failed}組取得不可）` : `Checked ${att.loaded}/${att.total} artists (${att.failed} unavailable)`;
    } else {
      statusEl.hidden = Boolean(att.rows.length);
      if (!att.rows.length) statusEl.textContent = ja ? '対象期間の出演イベントがありません。' : 'No artist events in this period.';
    }
    if (att?.failed > 0 && att.status !== 'loading' && att.status !== 'error') {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = ja ? '再試行' : 'Retry';
      button.addEventListener('click', () => window.parent.postMessage({ type: 'recap:retry-attendance' }, location.origin));
      statusEl.append(button);
    }
    statusEl.hidden = !statusEl.textContent;
  }
};

const updateMetricEdit = () => {
  syncChromeTargets();
  updateStatEdit();
  updateColumnEdit();
  updateTotalEdit();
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

const updateColumnEdit = () => {
  const edit = $('#column-edit');
  const marker = $('[data-ticket-metric-header]');
  edit.hidden = current().id !== 'keep' || !marker || !FACTS.places?.prefectures.length;
  if (edit.hidden) return;
  const box = marker.getBoundingClientRect();
  const device = $('#device').getBoundingClientRect();
  edit.style.left = `${box.right - device.left - 40}px`;
  edit.style.top = `${box.top - device.top - 10}px`;
  edit.setAttribute('aria-label', state.locale === 'ja' ? '会場と都道府県のランキングを切り替える' : 'Choose venue or prefecture ranking');
  edit.title = edit.getAttribute('aria-label');
};

const updateTotalEdit = () => {
  const edit = $('#total-edit');
  const marker = $('[data-total-metric-box]');
  edit.hidden = current().id !== 'keep' || !marker || Object.keys(ticketTotalMetrics()).length < 2;
  if (edit.hidden) return;
  const box = marker.getBoundingClientRect();
  const device = $('#device').getBoundingClientRect();
  edit.style.left = `${box.right - device.left - 40}px`;
  edit.style.top = `${box.top - device.top - 8}px`;
  edit.setAttribute('aria-label', state.locale === 'ja' ? '合計欄に表示する指標を選ぶ' : 'Choose the ticket total metric');
  edit.title = edit.getAttribute('aria-label');
};
