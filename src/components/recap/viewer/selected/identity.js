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
      { title: '社不型', sub: '週末より、平日の現場。' },
      { title: 'Weekday Menace', sub: 'More weekday events than weekends.' },
      (L) => L === 'ja'
        ? [[percent(weekdays), ['イベントが平日', `平日${t.weekdayEvents}件 / 土日祝など${t.events - t.weekdayEvents}件`]], ...volumeRows(L)]
        : [[percent(weekdays), ['of events on weekdays', `${t.weekdayEvents} weekday / ${t.events - t.weekdayEvents} weekend or holiday`]], ...volumeRows(L)]);
  }

  if (attendance?.status === 'ready' && !attendance.failed) {
    const top = [...attendance.rows].filter((r) => r.total >= 5 && r.attended / r.total >= 0.7)
      .sort((a, b) => b.attended * a.total - a.attended * b.total || b.attended - a.attended)[0];
    if (top) add('omaitsu', top.attended / top.total,
      { title: 'おまいつ型', sub: `${top.name}の現場を逃さない` },
      { title: 'Always There', sub: `Rarely misses ${top.name}` },
      (L) => [[`${top.rate}%`, [top.name, `${top.attended}/${top.total}${L === 'ja' ? '件' : ' events'}`]], ...volumeRows(L)]);
  }

  if (FACTS.travel?.share > 0.5) {
    const travel = FACTS.travel;
    add('ensei', travel.share,
      { title: '遠征型', sub: '地元より、遠征先の現場。' },
      { title: 'Road-Tripper', sub: 'Most events take you away from home.' },
      (L) => L === 'ja'
        ? [[percent(travel.share), ['イベントが地元エリア外', `${travel.away}/${travel.total}件`]], ...volumeRows(L)]
        : [[percent(travel.share), ['of events away from home', `${travel.away}/${travel.total} events`]], ...volumeRows(L)]);
  }

  if (hashigo >= 0.5) {
    add('hashigo', hashigo,
      { title: 'ハシゴ型', sub: '現場の日は、次の現場も。' },
      { title: 'Multi-Event Sprinter', sub: 'One event is rarely the whole day.' },
      (L) => L === 'ja'
        ? [[percent(hashigo), ['参戦日が複数イベント', `${t.multiEventDays}/${t.dates}日`]], [String(t.hops), ['日、会場もはしご', '1日で2会場以上']]]
        : [[percent(hashigo), ['of active dates had 2+ events', `${t.multiEventDays}/${t.dates} dates`]], [String(t.hops), ['venue-hop dates', '2+ venues in one day']]]);
  }

  if (t.listed >= 5 && t.topShare >= 0.55) {
    add('single', t.topShare,
      { title: '単推し型', sub: `${t.lead}が現場の中心` },
      { title: 'Single-Focus', sub: `Centered on ${t.lead}` },
      (L) => [[percent(t.topShare), [t.lead, `${t.leadEvents}/${t.listed}${L === 'ja' ? '件に出演' : ' events with artist info'}`]], ...volumeRows(L)]);
  }

  if (t.listed >= 5 && t.topShare < 0.55 && t.ddScore >= 0.5) {
    add('dd', t.ddScore,
      { title: 'DD・全方位型', sub: 'ひとりに偏らず、いろんな現場へ。' },
      { title: 'Wide-Net Explorer', sub: 'Different artists. Different outings.' },
      (L) => L === 'ja'
        ? [[percent(t.diversity), ['出演者分布のばらつき', `最多の出演者は${percent(t.topShare)}`]], [percent(t.turnover), ['出演者の入れ替わり', '同じ共演者ばかりなら下がる']]]
        : [[percent(t.diversity), ['artist diversity', `Leading artist: ${percent(t.topShare)}`]], [percent(t.turnover), ['lineup separation', 'Repeated co-bills reduce this score']]]);
  }

  if (t.events > 100) {
    add('eventer', 1 - Math.exp(-t.events / 104),
      { title: 'イベンターガチ勢', sub: `今年、${t.events}イベント。` },
      { title: 'Hardcore Eventer', sub: `${t.events} events this year.` },
      (L) => [...volumeRows(L), [String(Math.round(t.events / t.elapsedDays * 7 * 10) / 10), L === 'ja' ? ['件 / 週のペース', '対象期間の週平均'] : ['events per week', 'over this recap period']]]);
  }

  if (!candidates.length) {
    add('selective', 1 - t.activeShare,
      { title: 'マイペース型', sub: `${t.dates}日、現場へ。` },
      { title: 'At Your Own Pace', sub: `${t.dates} dates out at events.` },
      volumeRows);
  }
  return candidates.sort((a, b) => b.strength - a.strength)[0];
};
