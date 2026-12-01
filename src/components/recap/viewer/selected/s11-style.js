const TYPE = FACTS.type && {
  ja: [`${{ weekday: '平日', weekend: '週末' }[FACTS.type.when] ?? ''}${FACTS.type.hopper ? 'はしご派' : '現場派'}`, FACTS.type.single ? 'リピート派' : '顔ぶれいろいろ'],
  en: [`${{ weekday: 'Weekday ', weekend: 'Weekend ' }[FACTS.type.when] ?? ''}${FACTS.type.hopper ? 'hopper' : 'regular'}`, FACTS.type.single ? 'Repeat regular' : 'Mixed lineup']
};
const typeDetail = (L) => {
  const { hops, workdays = 0, daysOff = 0, lead, leadEvents } = FACTS.type;
  const parts = L === 'ja'
    ? [hops && `ハシゴ${hops}日`, [workdays && `平日${workdays}日`, daysOff && `休日${daysOff}日`].filter(Boolean).join('・')]
    : [hops && `${hops} ${plural(hops, 'hashigo day', 'hashigo days')}`, [workdays && `${workdays} ${plural(workdays, 'weekday', 'weekdays')}`, daysOff && `${daysOff} weekend/holiday days`].filter(Boolean).join(', ')];
  return parts.some(Boolean) ? parts.filter(Boolean) : [`${lead} ${leadEvents}`];
};
const OPTIONS = {
  type: TYPE && { value: 0, ja: { label: '参戦スタイル', stat: TYPE.ja.join('・'), unit: '', detail: typeDetail('ja') }, en: { label: 'Eventer style', stat: TYPE.en.join(' '), unit: '', detail: typeDetail('en') } },
  streak: FACTS.streak && { value: FACTS.streak.days, ja: { label: '最長連続参戦', unit: '日連続', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'ja')] }, en: { label: 'Longest streak', unit: 'day streak', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'en')] } },
  weekday: FACTS.weekday && { value: FACTS.weekday.count, ja: { label: '平日の現場', unit: '日', detail: ['平日も現場へ', '祝日・年末年始除く'] }, en: { label: 'Weekday runs', unit: plural(FACTS.weekday.count, 'weekday', 'weekdays'), detail: ['excluding JP holidays', 'and New Year'] } },
  hops: FACTS.hops && { value: FACTS.hops.total, ja: { label: 'ハシゴした日', unit: '日', detail: ['1日に2会場以上', '回った日'] }, en: { label: 'Hashigo days', unit: 'days', detail: ['hitting 2+ venues', 'in one day'] } },
  roam: FACTS.roam && { value: FACTS.roam.venues, ja: { label: '追っかけ会場数', unit: '会場', detail: [FACTS.roam.name, 'を追って巡った会場'] }, en: { label: 'Most venues for one artist', unit: 'venues', detail: ['followed', FACTS.roam.name] } },
  day: FACTS.peak && { value: FACTS.peak.count, ja: { label: 'いちばん濃かった1日', unit: '件', detail: [dayText(FACTS.peak.date, 'ja'), FACTS.peak.performer || '1日の最多イベント'] }, en: { label: 'Busiest single day', unit: 'events', detail: [dayText(FACTS.peak.date, 'en'), FACTS.peak.performer || 'in one day'] } },
  artist: FACTS.artist && { value: FACTS.artist.events, ja: { label: 'いちばん会った人', unit: '件', detail: [FACTS.artist.name, `${FACTS.artist.dates.length}日会った`] }, en: { label: 'Most-seen artist', unit: 'events', detail: [FACTS.artist.name, `across ${FACTS.artist.dates.length} days`] } }
};
if (FACTS.places) {
  const { countries, prefectures, cities } = FACTS.places;
  const [list, ja, en] = countries.length > 1 ? [countries, 'か国・地域', 'countries/regions'] : prefectures.length > 1 ? [prefectures, '都道府県', 'prefectures'] : [cities, '市区町村', 'cities/towns'];
  OPTIONS.places = { value: list.length, ja: { label: '開催地の広がり', unit: ja, detail: ['登録した', 'イベントの開催地'] }, en: { label: 'Places reached', unit: en, detail: ['across my', 'logged events'] } };
}
const STYLES = Object.fromEntries(Object.entries(OPTIONS).filter(([, option]) => option));
const DEFAULT_STYLE = ['streak', 'artist', 'day', ...Object.keys(STYLES)].find((key) => STYLES[key]) ?? '';

const factSentence = (L, style) => (STYLES[style] ? `${STYLES[style][L].stat ?? `${STYLES[style].value} ${STYLES[style][L].unit}`}, ${STYLES[style][L].detail.join(' ')}` : FACTS.moments[0].title);

const typeRows = (L) => {
  const t = FACTS.type;
  const ja = L === 'ja';
  return [
    ...(t.hops ? [[String(t.hops), ja ? ['日、会場をはしご', '1日で2会場以上'] : ['hashigo days', '2+ venues in one day']]] : []),
    ...(t.workdays && t.daysOff ? [[String(t.workdays), ja ? ['日が平日', `土日祝など${t.daysOff}日`] : [plural(t.workdays, 'weekday', 'weekdays'), `${t.daysOff} weekend/holiday days`]]] : t.workdays ? [[String(t.workdays), ja ? ['日、すべて平日'] : ['days, all weekdays']]] : t.daysOff ? [[String(t.daysOff), ja ? ['日、すべて土日祝など'] : ['weekend/holiday days']]] : []),
    [String(t.leadEvents), [t.lead, ja ? '出演イベント数' : 'events featuring them']]
  ];
};

SCENES.style = {
  say: (L) => `${TYPE[L].join(L === 'ja' ? '' : ' ')}. ${typeRows(L).map(([n, lines]) => `${n} ${lines.join(' ')}`).join('. ')}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const f = ja ? 'jp' : 'num';
    const size = Math.min(100, ...TYPE[L].map((line) => 324 / measure(line, 1, faceOf(line))));
    const rows = typeRows(L);
    const height = 292 / rows.length;
    let out = field(C.blue) + txt(ja ? 'あなたのイベンタータイプ' : 'Your eventer type', 18, 84, 22, { max: 324 });
    TYPE[L].forEach((line, i) => {
      const y = 178 + i * size * 1.05;
      out += stamp(b, spread(m.items, TYPE[L].length, i), 180, y - size * 0.36, txt(line, 18, y, size, { f: faceOf(line) }));
    });
    rows.forEach(([value, lines], i) => {
      const y = 296 + i * height;
      const dark = i % 2 === 1;
      const ink = dark ? C.white : C.ink;
      const row = rect(0, y, W, height - 2, dark ? C.ink : i ? C.page : C.cyan) + txt(value, 18, y + height / 2 + 24, 66, { f: 'num', fill: ink, max: 92 })
        + lines.map((line, k) => fitted(line, 124, y + height / 2 - 34 + k * 34, 218, 32, [24, 21, 18, 15, 12], { f: faceOf(line) === 'num' ? f : 'jp', fill: ink, middle: true })).join('');
      out += slide(arrive(b, spread([m.land - 0.6, m.settled - 0.6], rows.length, i)), i % 2 ? 390 : -390, 0, row);
    });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};

const placeList = () => {
  const { countries, prefectures, cities } = FACTS.places;
  const all = [...(countries.length > 1 ? countries : []), ...(prefectures.length > 1 ? prefectures : cities)];
  const list = [...(countries.length > 1 ? countries.slice(0, 4) : []), ...(prefectures.length > 1 ? prefectures : cities)].slice(0, 8);
  return { list, more: all.length - list.length };
};

SCENES.places = {
  say: (L) => {
    const p = FACTS.places;
    const ja = L === 'ja';
    return [[p.countries, ja ? 'か国・地域' : 'countries/regions'], [p.prefectures, ja ? '都道府県' : 'prefectures'], [p.cities, ja ? '市区町村' : 'cities/towns']].filter(([list]) => list.length).map(([list, unit]) => `${list.length} ${unit}`).join(', ') + spokenMore(placeList().more, 'places', L);
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { countries, prefectures, cities } = FACTS.places;
    const label = (x) => (ja ? x.name : PREFECTURES[x.name] ?? x.name);
    const abroad = countries.map((x) => ({ ...x, name: countryName(x.name, L) }));
    const stats = [[countries.length > 1 ? abroad : [], ja ? 'か国・地域' : 'countries/regions'], [prefectures, ja ? '都道府県' : 'prefectures'], [cities, ja ? '市区町村' : 'cities/towns']].filter(([list]) => list.length);
    const wide = W / stats.length;
    const { list: picked, more } = placeList();
    const list = picked.map((x) => (countries.includes(x) ? { ...x, name: countryName(x.name, L) } : x));
    const rows = Math.ceil(list.length / 2);
    const height = Math.min(84, (more ? 312 : 336) / rows);
    let out = field(C.blue);
    out += txt(ja ? 'イベノで見る開催地' : 'Where your log goes', 18, 88, 30, { f: ja ? 'jp' : 'num', max: 324 });
    out += rect(0, 203, W, 28, C.ink);
    stats.forEach(([items, unit], i) => {
      out += stamp(b, spread(m.items, stats.length, i), wide * (i + 0.5), 160, flat(String(items.length), wide * (i + 0.5), 188, 92, { fill: C.white, max: wide - 16 }) + txt(unit, wide * (i + 0.5), 222, 18, { anchor: 'middle', max: wide - 12 }));
    });
    list.forEach((place, i) => {
      const x = i % 2 ? 183 : 12;
      const y = 244 + Math.floor(i / 2) * height;
      out += stamp(b, spread([m.land - 0.6, m.settled - 0.4], list.length, i), x + 82, y + height / 2, rect(x, y, 165, height - 6, i % 4 === 0 || i % 4 === 3 ? C.ink : C.text) + fitted(label(place), x + 8, y + 8, 110, height - 16, [24, 20, 17, 14, 12], {}) + txt(ja ? `${place.dates}日` : `${place.dates}d`, x + 157, y + height / 2 + 6, 16, { f: ja ? 'ui' : 'num', fill: C.cyan, anchor: 'end', max: 40 }));
    });
    if (more) out += rect(0, 562, W, 26, C.ink) + txt(moreText(more, 'places', L), 342, 581, 16, { anchor: 'end' });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
