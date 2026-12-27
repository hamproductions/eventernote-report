const percent = (value) => `${Math.round(value * 100)}%`;
const omaitsuVolume = (row) => Math.log1p(Math.min(row.attended, 300)) / Math.log1p(300);
const omaitsuScore = (row) => Math.sqrt(row.attended / row.total * omaitsuVolume(row));
const regularArtists = (attendance) => attendance?.status === 'ready'
  ? attendance.rows.filter(row => row.total >= 5).sort((a, b) => omaitsuScore(b) - omaitsuScore(a) || b.attended - a.attended || a.name.localeCompare(b.name))
  : [];

// Each value from the lowest to the highest account in steps of 5%, from 325 accounts looked up in December 2026.
const EVENTERS = {
  shafu: [0, 0, 0.029, 0.048, 0.066, 0.08, 0.086, 0.105, 0.115, 0.125, 0.137, 0.152, 0.166, 0.175, 0.195, 0.217, 0.244, 0.267, 0.299, 0.349, 0.519],
  hashigo: [0, 0, 0, 0, 0.018, 0.028, 0.033, 0.043, 0.051, 0.064, 0.071, 0.08, 0.086, 0.097, 0.108, 0.123, 0.14, 0.161, 0.181, 0.222, 0.492],
  ensei: [0, 0.025, 0.045, 0.057, 0.072, 0.086, 0.095, 0.115, 0.128, 0.143, 0.158, 0.176, 0.204, 0.223, 0.244, 0.279, 0.304, 0.35, 0.394, 0.514, 0.75],
  single: [0, 0.115, 0.149, 0.172, 0.203, 0.247, 0.279, 0.303, 0.326, 0.357, 0.385, 0.411, 0.444, 0.494, 0.53, 0.571, 0.637, 0.686, 0.755, 0.866, 1],
  dd: [0, 0, 0.117, 0.247, 0.337, 0.401, 0.455, 0.491, 0.531, 0.555, 0.607, 0.638, 0.669, 0.688, 0.723, 0.747, 0.779, 0.819, 0.857, 0.885, 0.953],
  eventer: [2, 18, 22, 29, 35, 39, 41, 46, 52, 56, 60, 66, 73, 81, 87, 96, 112, 122, 145, 166, 305],
  omaitsu: [0.068, 0.182, 0.264, 0.32, 0.35, 0.386, 0.425, 0.451, 0.472, 0.498, 0.527, 0.556, 0.607, 0.64, 0.664, 0.684, 0.714, 0.737, 0.762, 0.799, 0.878]
};
const standing = (id, value) => {
  const steps = EVENTERS[id];
  const above = steps.findIndex(step => step > value);
  if (above < 0) return 1;
  if (!above) return 0;
  const within = (value - steps[above - 1]) / (steps[above] - steps[above - 1]);
  return (above - 1 + within) / (steps.length - 1);
};
const typical = (id) => EVENTERS[id][(EVENTERS[id].length - 1) / 2];

const eventerSignals = (attendance) => {
  const t = FACTS.type;
  if (!t) return [];
  const weekday = t.weekdayEvents / Math.max(1, t.events);
  const hashigo = t.hops / Math.max(1, t.dates);
  const artists = regularArtists(attendance);
  const regular = artists.find(row => row.attended / row.total >= .7) ?? artists[0];
  const travel = FACTS.travel;
  const usual = (id, L) => L === 'ja' ? `みんなの真ん中は${percent(typical(id))}` : `typical ${percent(typical(id))}`;
  return [
    { id: 'shafu', ja: '社不型', en: 'Weekday Menace', score: FACTS.timing ? standing('shafu', weekday) : null, eligible: Boolean(FACTS.timing && t.weekdayEvents >= 5 && weekday >= .4), detail: L => L === 'ja' ? `平日${t.weekdayEvents} / 全${t.events}イベント（${percent(weekday)}） · ${usual('shafu', L)} · 40%以上で該当` : `${t.weekdayEvents}/${t.events} events on weekdays (${percent(weekday)}) · ${usual('shafu', L)} · 40%+` },
    { id: 'omaitsu', artist: regular?.name, ja: 'おまいつ型', en: 'Always There', score: regular ? standing('omaitsu', omaitsuScore(regular)) : null, eligible: Boolean(regular && regular.attended / regular.total >= .7), detail: L => regular ? `${regular.name} · ${regular.attended}/${regular.total} · ${L === 'ja' ? `参加率${percent(regular.attended / regular.total)}と参加数で比較 · 開催5件以上・参加70%以上で該当` : `compared by rate (${percent(regular.attended / regular.total)}) and number of events · 5+ available, 70%+ attended`}` : L === 'ja' ? '開催5件以上の出演イベントを確認できていません' : 'No complete artist catalog with 5+ events available' },
    { id: 'ensei', ja: '遠征型', en: 'Traveling Fan', score: travel ? standing('ensei', travel.share) : null, eligible: Boolean(travel && travel.away >= 3 && travel.share >= .3), detail: L => travel ? L === 'ja' ? `いちばん多い地方の外 ${travel.away}/${travel.total}件（${percent(travel.share)}） · ${usual('ensei', L)} · 30%以上で該当` : `${travel.away}/${travel.total} events outside your main region (${percent(travel.share)}) · ${usual('ensei', L)} · 30%+` : L === 'ja' ? '開催地を確認できないイベントが多いため未集計' : 'Too many events without a verified location' },
    { id: 'hashigo', ja: 'ハシゴ型', en: 'Multi-Event Sprinter', score: standing('hashigo', hashigo), eligible: t.hops >= 3 && hashigo >= .12, detail: L => L === 'ja' ? `1日2会場以上 ${t.hops}/${t.dates}日（${percent(hashigo)}） · ${usual('hashigo', L)} · 同じ会場の昼夜は含まず · 3日以上かつ12%以上で該当` : `2+ venues on ${t.hops}/${t.dates} dates (${percent(hashigo)}) · ${usual('hashigo', L)} · two shows at one venue do not count · 3+ dates and 12%+` },
    { id: 'single', ja: '単推し型', en: 'Single-Focus', score: t.listed ? standing('single', t.topShare) : null, eligible: t.listed >= 5 && t.topShare >= .55, detail: L => L === 'ja' ? `${t.lead} · ${t.leadEvents}/${t.listed}件（${percent(t.topShare)}） · ${usual('single', L)} · 55%以上で該当` : `${t.lead} · ${t.leadEvents}/${t.listed} events (${percent(t.topShare)}) · ${usual('single', L)} · 55%+` },
    { id: 'dd', ja: 'DD型', en: 'Wide Interests', score: t.listed ? standing('dd', t.ddScore) : null, eligible: t.listed >= 5 && t.uniqueArtists >= 3 && t.concentration < .55 && t.ddScore >= .65, detail: L => L === 'ja' ? `分布${percent(t.diversity)} × 入れ替わり${percent(t.turnover)} = ${percent(t.ddScore)} · ${usual('dd', L)} · ${t.uniqueArtists}組 · 65%以上で該当` : `Diversity ${percent(t.diversity)} × lineup separation ${percent(t.turnover)} = ${percent(t.ddScore)} · ${usual('dd', L)} · ${t.uniqueArtists} artists · 65%+` },
    { id: 'eventer', ja: 'イベンターガチ勢', en: 'Hardcore eventgoer', score: standing('eventer', t.events), eligible: t.events > 100, detail: L => L === 'ja' ? `${t.events}イベント · みんなの真ん中は${Math.round(typical('eventer'))}件 · 100件超で該当` : `${t.events} events · typical ${Math.round(typical('eventer'))} · more than 100` },
    { id: 'selective', ja: 'マイペース型', en: 'At Your Own Pace', score: 1 - standing('eventer', t.events), eligible: false, detail: L => L === 'ja' ? `現場${t.dates}/${t.elapsedDays}日 · 他の条件に該当しない場合` : `${t.dates}/${t.elapsedDays} active days · fallback when no other type qualifies` }
  ];
};

const resolveStandoutType = (attendance) => {
  const t = FACTS.type;
  if (!t) return null;
  const candidates = [];
  const signals = eventerSignals(attendance);
  const add = (id, ja, en, rows, evidence = null) => {
    const signal = signals.find(item => item.id === id);
    if (signal.eligible || id === 'selective') candidates.push({ id, strength: signal.score, ja, en, rows, evidence });
  };
  const volumeRows = (L) => L === 'ja'
    ? [[String(t.events), ['件のイベント', `参加日数 ${t.dates}日`]]]
    : [[String(t.events), ['events logged', `across ${t.dates} days`]]];
  const weekdays = t.weekdayEvents / t.events;
  const hashigo = t.hops / t.dates;

  if (weekdays) {
    add('shafu',
      { title: '社不型', sub: `現場の${percent(weekdays)}が平日。` },
      { title: 'Weekday Menace', sub: `${percent(weekdays)} of your events fell on weekdays.` },
      (L) => L === 'ja'
        ? [[percent(weekdays), ['イベントが平日', `平日${t.weekdayEvents}件 / 土日祝など${t.events - t.weekdayEvents}件`]], ...volumeRows(L)]
        : [[percent(weekdays), ['of events on weekdays', `${t.weekdayEvents} weekday / ${t.events - t.weekdayEvents} weekend or holiday`]], ...volumeRows(L)]);
  }

  const top = regularArtists(attendance).find(row => row.attended / row.total >= .7);
  if (top) {
    const missed = Math.max(0, top.total - top.attended);
    add('omaitsu',
      { title: 'おまいつ型', sub: `${top.name}のイベント参加率と参加数。` },
      { title: 'Always There', sub: `Attendance rate and event count for ${top.name}.` },
      (L) => [[`${top.rate}%`, [top.name, L === 'ja' ? `参加 ${top.attended} / 開催 ${top.total} / 不参加 ${missed}` : `${top.attended} attended / ${top.total} available / ${missed} missed`]]],
      { kind: 'omaitsu', name: top.name, attended: top.attended, total: top.total, missed, rate: top.rate });
  }

  const travel = FACTS.travel;
  if (travel) {
    add('ensei',
      { title: '遠征型', sub: `現場の${percent(travel.share)}が地元エリア外。` },
      { title: 'Traveling Fan', sub: `${percent(travel.share)} of events away from home.` },
      (L) => [[percent(travel.share), [L === 'ja' ? 'イベントが地元エリア外' : 'of events away from home', `${travel.away}/${travel.total}${L === 'ja' ? '件' : ' events'}`]], ...volumeRows(L)]);
  }

  add('hashigo',
    { title: 'ハシゴ型', sub: `参戦日の${percent(hashigo)}で会場をハシゴ。` },
    { title: 'Multi-Event Sprinter', sub: `${percent(hashigo)} of event dates had 2+ venues.` },
    (L) => L === 'ja'
      ? [[percent(hashigo), ['参戦日が2会場以上', `${t.hops}/${t.dates}日`]], [String(t.multiEventDays), ['日、複数イベント', '同じ会場の昼夜も含む']]]
      : [[percent(hashigo), ['of active dates had 2+ venues', `${t.hops}/${t.dates} dates`]], [String(t.multiEventDays), ['multi-event dates', 'incl. two shows at one venue']]]);

  if (t.listed) {
    add('single',
      { title: '単推し型', sub: `参加イベントの${percent(t.topShare)}に${t.lead}が出演。` },
      { title: 'Single-Focus', sub: `${percent(t.topShare)} of events featured ${t.lead}.` },
      (L) => [[percent(t.topShare), [t.lead, `${t.leadEvents}/${t.listed}${L === 'ja' ? '件に出演' : ' events with artist info'}`]], ...volumeRows(L)]);
  }

  if (t.listed) {
    add('dd',
      { title: 'DD型', sub: `${FACTS.favorites.length ? '推し' : '上位'}${t.uniqueArtists}組のイベントに参加。` },
      { title: 'DD · Wide Interests', sub: `Your year with ${t.uniqueArtists} ${FACTS.favorites.length ? 'favorites' : 'main artists'}.` },
      (L) => L === 'ja'
        ? [[percent(t.diversity), ['出演者分布のばらつき', `最多の出演者は${percent(t.topShare)}`]], [percent(t.turnover), ['出演者の入れ替わり', '同じ共演者ばかりなら下がる']]]
        : [[percent(t.diversity), ['artist diversity', `Leading artist: ${percent(t.topShare)}`]], [percent(t.turnover), ['lineup separation', 'Repeated co-bills reduce this score']]],
      { kind: 'dd', artists: t.artistMix });
  }

  if (t.events > 100) {
    const weekly = Math.round(t.events / t.elapsedDays * 7 * 10) / 10;
    add('eventer',
      { title: 'イベンターガチ勢', sub: `平均、週${weekly}イベント。` },
      { title: 'Hardcore eventgoer', sub: `${weekly} events per week on average.` },
      (L) => [[String(weekly), L === 'ja' ? ['件 / 週のペース', '対象期間の週平均'] : ['events per week', 'over the selected period']], [percent(t.activeShare), L === 'ja' ? ['イベントに参加した日', `${t.dates}/${t.elapsedDays}日`] : ['of days had an event', `${t.dates}/${t.elapsedDays} days`]]]);
  }

  if (!candidates.length) {
    add('selective',
      { title: 'マイペース型', sub: `現場は${dayText(FACTS.moments[0].date, 'ja')}から。` },
      { title: 'At Your Own Pace', sub: `First event: ${dayText(FACTS.moments[0].date, 'en')}.` },
      volumeRows);
  }
  return candidates.sort((a, b) => b.strength - a.strength)[0];
};
