const percent = (value) => `${Math.round(value * 100)}%`;
const omaitsuVolume = (row) => Math.log1p(Math.min(row.attended, 300)) / Math.log1p(300);
const omaitsuScore = (row) => Math.sqrt(row.attended / row.total * omaitsuVolume(row));
const regularArtists = (attendance) => attendance?.status === 'ready' && !attendance.failed
  ? attendance.rows.filter(row => row.total >= 5).sort((a, b) => omaitsuScore(b) - omaitsuScore(a) || b.attended - a.attended || a.name.localeCompare(b.name))
  : [];

const eventerSignals = (attendance) => {
  const t = FACTS.type;
  if (!t) return [];
  const weekday = t.weekdayEvents / Math.max(1, t.events);
  const hashigo = t.multiEventDays / Math.max(1, t.dates);
  const artists = regularArtists(attendance);
  const regular = artists.find(row => row.attended / row.total >= .7) ?? artists[0];
  const prefectures = FACTS.places?.prefectures.length ?? 0;
  const breadth = FACTS.places ? 1 - Math.exp(-Math.max(0, prefectures - 1) / 8) : null;
  const travel = FACTS.travel;
  const away = travel?.share ?? null;
  const travelScore = away === null && breadth === null ? null : Math.max(away ?? 0, breadth ?? 0);
  return [
    { id: 'shafu', ja: '社不型', en: 'Weekday Menace', score: FACTS.timing ? weekday : null, eligible: Boolean(FACTS.timing && weekday > .5), detail: L => L === 'ja' ? `平日${t.weekdayEvents} / 全${t.events}イベント · 50%超` : `${t.weekdayEvents}/${t.events} events on weekdays · above 50%` },
    { id: 'omaitsu', artist: regular?.name, ja: 'おまいつ型', en: 'Always There', score: regular ? omaitsuScore(regular) : null, eligible: Boolean(regular && regular.attended / regular.total >= .7), detail: L => regular ? `${regular.name} · ${regular.attended}/${regular.total} · ${L === 'ja' ? `参加率${percent(regular.attended / regular.total)} × 参加量${percent(omaitsuVolume(regular))}の平方根。参加量は対数、300件で100%。開催5件以上・参加70%以上` : `sqrt(rate ${percent(regular.attended / regular.total)} × volume ${percent(omaitsuVolume(regular))}). Volume is logarithmic, 100% at 300. 5+ available, 70%+ attended`}` : L === 'ja' ? '開催5件以上の出演イベントを確認できていません' : 'No complete artist catalog with 5+ events available' },
    { id: 'ensei', ja: '遠征型', en: 'Traveling Fan', score: travelScore, eligible: (away ?? 0) > .5 || prefectures >= 5, detail: L => L === 'ja' ? `${prefectures}都道府県${travel ? ` · 地元外${travel.away}/${travel.total}件` : ' · 地元エリア未設定'} · 5都道府県以上、または地元外50%超` : `${prefectures} prefectures${travel ? ` · ${travel.away}/${travel.total} away` : ' · home area unavailable'} · 5+ prefectures or above 50% away` },
    { id: 'hashigo', ja: 'ハシゴ型', en: 'Multi-Event Sprinter', score: hashigo, eligible: hashigo >= .5, detail: L => L === 'ja' ? `複数イベント${t.multiEventDays}/${t.dates}日 · 複数会場${t.hops}日 · 50%以上` : `2+ events on ${t.multiEventDays}/${t.dates} dates · ${t.hops} venue-hop dates · 50%+` },
    { id: 'single', ja: '単推し型', en: 'Single-Focus', score: t.listed ? t.topShare : null, eligible: t.listed >= 5 && t.topShare >= .55 && t.concentration >= .55, detail: L => L === 'ja' ? `${t.lead} · ${t.leadEvents}/${t.listed}件 · シェア・集中度とも55%以上` : `${t.lead} · ${t.leadEvents}/${t.listed} events · share and concentration both 55%+` },
    { id: 'dd', ja: 'DD型', en: 'Wide Interests', score: t.listed ? t.ddScore : null, eligible: t.listed >= 5 && t.uniqueArtists >= 3 && t.concentration < .55 && t.ddScore >= .5, detail: L => L === 'ja' ? `分布${percent(t.diversity)} × 入れ替わり${percent(t.turnover)} · ${t.uniqueArtists}組 · スコア50%以上` : `Diversity ${percent(t.diversity)} × lineup separation ${percent(t.turnover)} · ${t.uniqueArtists} artists · score 50%+` },
    { id: 'eventer', ja: 'イベンターガチ勢', en: 'Hardcore eventgoer', score: clamp(Math.log(Math.max(100, Math.min(t.events, 300)) / 100) / Math.log(3), 0, 1), eligible: t.events > 100, detail: L => L === 'ja' ? `${t.events}イベント · 100件超から対数で加点、300件で100%` : `${t.events} events · logarithmic above 100, reaches 100% at 300` },
    { id: 'selective', ja: 'マイペース型', en: 'At Your Own Pace', score: 1 - t.activeShare, eligible: false, detail: L => L === 'ja' ? `現場${t.dates}/${t.elapsedDays}日 · 他の条件に該当しない場合` : `${t.dates}/${t.elapsedDays} active days · fallback when no other type qualifies` }
  ];
};

const resolveStandoutType = (attendance) => {
  const t = FACTS.type;
  if (!t) return null;
  const candidates = [];
  const add = (id, strength, ja, en, rows, evidence = null) => candidates.push({ id, strength, ja, en, rows, evidence });
  const volumeRows = (L) => L === 'ja'
    ? [[String(t.events), ['件のイベント', `参加日数 ${t.dates}日`]]]
    : [[String(t.events), ['events logged', `across ${t.dates} days`]]];
  const weekdays = t.weekdayEvents / t.events;
  const hashigo = t.multiEventDays / t.dates;

  if (FACTS.timing && weekdays > 0.5) {
    add('shafu', weekdays,
      { title: '社不型', sub: `現場の${percent(weekdays)}が平日。` },
      { title: 'Weekday Menace', sub: `${percent(weekdays)} of your events fell on weekdays.` },
      (L) => L === 'ja'
        ? [[percent(weekdays), ['イベントが平日', `平日${t.weekdayEvents}件 / 土日祝など${t.events - t.weekdayEvents}件`]], ...volumeRows(L)]
        : [[percent(weekdays), ['of events on weekdays', `${t.weekdayEvents} weekday / ${t.events - t.weekdayEvents} weekend or holiday`]], ...volumeRows(L)]);
  }

  if (attendance?.status === 'ready' && !attendance.failed) {
    const top = regularArtists(attendance).find(row => row.attended / row.total >= .7);
    if (top) {
      const missed = Math.max(0, top.total - top.attended);
      add('omaitsu', omaitsuScore(top),
        { title: 'おまいつ型', sub: `${top.name}のイベント参加率と参加数。` },
        { title: 'Always There', sub: `Attendance rate and event count for ${top.name}.` },
        (L) => [[`${top.rate}%`, [top.name, L === 'ja' ? `参加 ${top.attended} / 開催 ${top.total} / 不参加 ${missed}` : `${top.attended} attended / ${top.total} available / ${missed} missed`]]],
        { kind: 'omaitsu', name: top.name, attended: top.attended, total: top.total, missed, rate: top.rate });
    }
  }

  const prefectures = FACTS.places?.prefectures.length ?? 0;
  const awayShare = FACTS.travel?.share > 0.5 ? FACTS.travel.share : 0;
  const breadth = prefectures >= 5 ? 1 - Math.exp(-(prefectures - 1) / 8) : 0;
  if (awayShare || breadth) {
    const travel = FACTS.travel;
    const byShare = awayShare >= breadth;
    add('ensei', Math.max(awayShare, breadth),
      { title: '遠征型', sub: byShare ? `現場の${percent(awayShare)}が地元エリア外。` : `今年の現場は、${prefectures}都道府県。` },
      { title: 'Traveling Fan', sub: byShare ? `${percent(awayShare)} of events away from home.` : `Events across ${prefectures} prefectures.` },
      (L) => byShare
        ? [[percent(travel.share), [L === 'ja' ? 'イベントが地元エリア外' : 'of events away from home', `${travel.away}/${travel.total}${L === 'ja' ? '件' : ' events'}`]], ...volumeRows(L)]
        : [[String(prefectures), [L === 'ja' ? '都道府県で参加' : 'prefectures visited', L === 'ja' ? '住所が確認できた開催地' : 'from verified venue addresses']], ...volumeRows(L)]);
  }

  if (hashigo >= 0.5) {
    add('hashigo', hashigo,
      { title: 'ハシゴ型', sub: `参戦日の${percent(hashigo)}で複数イベント。` },
      { title: 'Multi-Event Sprinter', sub: `${percent(hashigo)} of event dates had multiple events.` },
      (L) => L === 'ja'
        ? [[percent(hashigo), ['参戦日が複数イベント', `${t.multiEventDays}/${t.dates}日`]], [String(t.hops), ['日、会場もはしご', '1日で2会場以上']]]
        : [[percent(hashigo), ['of active dates had 2+ events', `${t.multiEventDays}/${t.dates} dates`]], [String(t.hops), ['venue-hop dates', '2+ venues in one day']]]);
  }

  if (t.listed >= 5 && t.topShare >= 0.55 && t.concentration >= 0.55) {
    add('single', t.topShare,
      { title: '単推し型', sub: `参加イベントの${percent(t.topShare)}に${t.lead}が出演。` },
      { title: 'Single-Focus', sub: `${percent(t.topShare)} of events featured ${t.lead}.` },
      (L) => [[percent(t.topShare), [t.lead, `${t.leadEvents}/${t.listed}${L === 'ja' ? '件に出演' : ' events with artist info'}`]], ...volumeRows(L)]);
  }

  if (t.listed >= 5 && t.uniqueArtists >= 3 && t.concentration < 0.55 && t.ddScore >= 0.5) {
    add('dd', t.ddScore,
      { title: 'DD型', sub: `${FACTS.favorites.length ? '推し' : '上位'}${t.uniqueArtists}組のイベントに参加。` },
      { title: 'DD · Wide Interests', sub: `Your year with ${t.uniqueArtists} ${FACTS.favorites.length ? 'favorites' : 'main artists'}.` },
      (L) => L === 'ja'
        ? [[percent(t.diversity), ['出演者分布のばらつき', `最多の出演者は${percent(t.topShare)}`]], [percent(t.turnover), ['出演者の入れ替わり', '同じ共演者ばかりなら下がる']]]
        : [[percent(t.diversity), ['artist diversity', `Leading artist: ${percent(t.topShare)}`]], [percent(t.turnover), ['lineup separation', 'Repeated co-bills reduce this score']]],
      { kind: 'dd', artists: t.artistMix });
  }

  if (t.events > 100) {
    const weekly = Math.round(t.events / t.elapsedDays * 7 * 10) / 10;
    add('eventer', Math.log(Math.min(t.events, 300) / 100) / Math.log(3),
      { title: 'イベンターガチ勢', sub: `平均、週${weekly}イベント。` },
      { title: 'Hardcore eventgoer', sub: `${weekly} events per week on average.` },
      (L) => [[String(weekly), L === 'ja' ? ['件 / 週のペース', '対象期間の週平均'] : ['events per week', 'over the selected period']], [percent(t.activeShare), L === 'ja' ? ['イベントに参加した日', `${t.dates}/${t.elapsedDays}日`] : ['of days had an event', `${t.dates}/${t.elapsedDays} days`]]]);
  }

  if (!candidates.length) {
    add('selective', 1 - t.activeShare,
      { title: 'マイペース型', sub: `現場は${dayText(FACTS.moments[0].date, 'ja')}から。` },
      { title: 'At Your Own Pace', sub: `First event: ${dayText(FACTS.moments[0].date, 'en')}.` },
      volumeRows);
  }
  const signals = eventerSignals(attendance);
  return candidates.map(candidate => ({ ...candidate, strength: signals.find(signal => signal.id === candidate.id).score })).sort((a, b) => b.strength - a.strength)[0];
};
