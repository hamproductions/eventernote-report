const percent = (value) => `${Math.round(value * 100)}%`;

const resolveStandoutType = (attendance) => {
  const t = FACTS.type;
  if (!t) return null;
  const candidates = [];
  const add = (id, strength, ja, en, rows) => candidates.push({ id, strength, ja, en, rows });
  const volumeRows = (L) => L === 'ja'
    ? [[String(t.events), ['件のイベント', `${t.dates}日、現場へ`]]]
    : [[String(t.events), ['events logged', `${t.dates} active dates`]]];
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
    const top = [...attendance.rows].filter((r) => r.total >= 5 && r.attended / r.total >= 0.7)
      .sort((a, b) => b.attended * a.total - a.attended * b.total || b.attended - a.attended)[0];
    if (top) add('omaitsu', top.attended / top.total,
      { title: 'おまいつ型', sub: `${top.name}の現場${top.rate}%` },
      { title: 'Always There', sub: `${top.rate}% of ${top.name}'s events.` },
      (L) => [[`${top.rate}%`, [top.name, `${top.attended}/${top.total}${L === 'ja' ? '件' : ' events'}`]], ...volumeRows(L)]);
  }

  const prefectures = FACTS.places?.prefectures.length ?? 0;
  const awayShare = FACTS.travel?.share > 0.5 ? FACTS.travel.share : 0;
  const breadth = prefectures >= 5 ? 1 - Math.exp(-(prefectures - 1) / 8) : 0;
  if (awayShare || breadth) {
    const travel = FACTS.travel;
    const byShare = awayShare >= breadth;
    add('ensei', Math.max(awayShare, breadth),
      { title: '遠征型', sub: byShare ? `現場の${percent(awayShare)}が地元エリア外。` : `今年の現場は、${prefectures}都道府県。` },
      { title: 'Road-Tripper', sub: byShare ? `${percent(awayShare)} of events away from home.` : `Events across ${prefectures} prefectures.` },
      (L) => byShare
        ? [[percent(travel.share), [L === 'ja' ? 'イベントが地元エリア外' : 'of events away from home', `${travel.away}/${travel.total}${L === 'ja' ? '件' : ' events'}`]], ...volumeRows(L)]
        : [[String(prefectures), [L === 'ja' ? '都道府県の現場へ' : 'prefectures visited', L === 'ja' ? '住所が確認できた開催地' : 'from verified venue addresses']], ...volumeRows(L)]);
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
      { title: '単推し型', sub: `現場の${percent(t.topShare)}に${t.lead}` },
      { title: 'Single-Focus', sub: `${percent(t.topShare)} of events featured ${t.lead}.` },
      (L) => [[percent(t.topShare), [t.lead, `${t.leadEvents}/${t.listed}${L === 'ja' ? '件に出演' : ' events with artist info'}`]], ...volumeRows(L)]);
  }

  if (t.listed >= 5 && t.uniqueArtists >= 3 && t.concentration < 0.55 && t.ddScore >= 0.5) {
    add('dd', t.ddScore,
      { title: 'DD・全方位型', sub: `${FACTS.favorites.length ? '推し' : '上位'}${t.uniqueArtists}組に、偏りすぎず。` },
      { title: 'Wide-Net Explorer', sub: `Spread across ${t.uniqueArtists} ${FACTS.favorites.length ? 'favorites' : 'main artists'}.` },
      (L) => L === 'ja'
        ? [[percent(t.diversity), ['出演者分布のばらつき', `最多の出演者は${percent(t.topShare)}`]], [percent(t.turnover), ['出演者の入れ替わり', '同じ共演者ばかりなら下がる']]]
        : [[percent(t.diversity), ['artist diversity', `Leading artist: ${percent(t.topShare)}`]], [percent(t.turnover), ['lineup separation', 'Repeated co-bills reduce this score']]]);
  }

  if (t.events > 100) {
    const weekly = Math.round(t.events / t.elapsedDays * 7 * 10) / 10;
    add('eventer', Math.log(Math.min(t.events, 500) / 100) / Math.log(5),
      { title: 'イベンターガチ勢', sub: `平均、週${weekly}イベント。` },
      { title: 'Hardcore Eventer', sub: `${weekly} events per week on average.` },
      (L) => [[String(weekly), L === 'ja' ? ['件 / 週のペース', '対象期間の週平均'] : ['events per week', 'over this recap period']], [percent(t.activeShare), L === 'ja' ? ['日々が現場の日', `${t.dates}/${t.elapsedDays}日`] : ['of days had an event', `${t.dates}/${t.elapsedDays} days`]]]);
  }

  if (!candidates.length) {
    add('selective', 1 - t.activeShare,
      { title: 'マイペース型', sub: `現場は${dayText(FACTS.moments[0].date, 'ja')}から。` },
      { title: 'At Your Own Pace', sub: `First event: ${dayText(FACTS.moments[0].date, 'en')}.` },
      volumeRows);
  }
  return candidates.sort((a, b) => b.strength - a.strength)[0];
};
