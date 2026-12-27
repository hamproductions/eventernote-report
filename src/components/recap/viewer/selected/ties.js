const tiedGroups = () => {
  const id = current().id;
  if (id === 'keep') return [];
  const groups = FACTS.ties?.[id] ?? [];
  const visible = id === 'artist' ? FACTS.artistRanking.slice(0, 4).map(row => row.name) : id === 'lineup' ? (FACTS.lineup ?? []).map(row => row.name) : [];
  const dates = { day: FACTS.peak?.date, multi: FACTS.rooms?.date, busiestWeekend: FACTS.busiestWeekend?.sat, busiestWeek: FACTS.busiestWeek?.dates[0], week: FACTS.week?.dates[0], streak: FACTS.streak?.start };
  return groups.filter(group => {
    if (visible.includes(group.name)) return false;
    if (dates[id] && group.date === dates[id]) return false;
    if (id === 'month' && group.month === FACTS.month?.month) return false;
    if (id === 'venue' && group.name === FACTS.venue?.name) return false;
    return true;
  });
};
const tiedHeading = (group, L) => group.name ?? (group.month ? monthName(group.month, L) : group.end ? spanText([group.date, group.end], L) : dayText(group.date, L));
const renderTiedRecords = () => {
  const L = state.locale;
  const units = { events: L === 'ja' ? '件のイベント' : 'events', venues: L === 'ja' ? '会場' : 'venues', dates: L === 'ja' ? '日' : 'days', rate: '' };
  $('#sheet-title').textContent = L === 'ja' ? '同率の記録' : 'Tied records';
  $('#list').innerHTML = tiedGroups().map(group => `<li class="tie-group"><details><summary class="tie-heading"><h3>${escapeXml(tiedHeading(group, L))}</h3><span>${group.value} ${units[group.unit]}</span></summary><ul>${eventRecordsHtml(selectionRows({ ids: group.ids }))}</ul></details></li>`).join('');
};

const syncTraitDetails = () => {
  const details = $('#trait-details');
  details.hidden = !state.started || current().id !== 'style';
  const L = state.locale;
  details.querySelector('summary').textContent = L === 'ja' ? '他のタイプを見る' : 'View other traits';
  const content = eventerSignals(state.attendance).map(signal => {
    const score = signal.score === null ? (L === 'ja' ? '未集計' : 'Unavailable') : percent(signal.score);
    const selected = signal.id === STANDOUT.id;
    const status = selected ? (L === 'ja' ? '選ばれたタイプ' : 'Selected type') : signal.id === 'selective' ? (L === 'ja' ? '他の条件に該当しない場合' : 'Fallback type') : signal.eligible ? (L === 'ja' ? '条件に該当' : 'Qualifies') : (L === 'ja' ? '条件未達' : 'Below threshold');
    const concentration = ['single', 'dd'].includes(signal.id) ? (L === 'ja' ? ` · 集中度${percent(FACTS.type.concentration)}${signal.id === 'dd' ? '（55%未満が条件）' : ''}` : ` · Concentration ${percent(FACTS.type.concentration)}${signal.id === 'dd' ? ' (must be below 55%)' : ''}`) : '';
    const formula = signal.id === 'ensei' && FACTS.places ? ` · 1 − exp(−(${FACTS.places.prefectures.length} − 1)/8)` : '';
    const selection = signal.id === 'omaitsu' && signal.artist ? { title: signal[L], artist: signal.artist, status: 'attended' } : { title: signal[L], ids: recordIds(traitRecords(signal.id)) };
    return `<li data-selected="${selected}"><div><h3><button type="button" class="trait-inspect" data-inspect="${recordPayload(selection)}">${escapeXml(signal[L])}</button></h3><strong><button type="button" class="trait-inspect" data-inspect="${recordPayload(selection)}">${score}</button></strong></div><p>${escapeXml(signal.detail(L) + concentration + formula)}</p><span>${signal.score === null ? (L === 'ja' ? '必要なデータが不足しています' : 'Required data is unavailable') : status}</span></li>`;
  }).join('');
  if (details.querySelector('ul').innerHTML !== content) details.querySelector('ul').innerHTML = content;
  details.querySelector('p').textContent = L === 'ja' ? '各指標を0〜100%に換算。条件を満たした中で最も高いタイプを選びます。全ユーザー内の順位ではありません。' : 'Signals normalized to 0–100%. The strongest qualifying signal wins. These are not percentiles among users.';
};
