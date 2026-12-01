let STANDOUT = resolveStandoutType(null);

const OPTIONS = {
  type: STANDOUT && { value: 0, ja: { label: 'イベンタータイプ', stat: STANDOUT.ja.title, unit: '', detail: [STANDOUT.ja.sub] }, en: { label: 'Eventer type', stat: STANDOUT.en.title, unit: '', detail: [STANDOUT.en.sub] } },
  streak: FACTS.streak && { value: FACTS.streak.days, ja: { label: '最長連続参戦', unit: '日連続', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'ja')] }, en: { label: 'Longest streak', unit: 'day streak', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'en')] } },
  weekday: FACTS.weekday && { value: FACTS.weekday.count, ja: { label: '平日の現場', unit: '日', detail: ['平日も現場へ', '祝日・年末年始除く'] }, en: { label: 'Weekday runs', unit: plural(FACTS.weekday.count, 'weekday', 'weekdays'), detail: ['excluding JP holidays', 'and New Year'] } },
  hops: FACTS.hops && { value: FACTS.hops.total, ja: { label: 'ハシゴした日', unit: '日', detail: ['1日に2会場以上', '回った日'] }, en: { label: 'Hashigo days', unit: 'days', detail: ['hitting 2+ venues', 'in one day'] } },
  roam: FACTS.roam && { value: FACTS.roam.venues, ja: { label: '追っかけ会場数', unit: '会場', detail: [FACTS.roam.name, 'を追って巡った会場'] }, en: { label: 'Most venues for one artist', unit: 'venues', detail: ['followed', FACTS.roam.name] } },
  day: FACTS.peak && { value: FACTS.peak.count, ja: { label: 'いちばん濃かった1日', unit: '件', detail: [dayText(FACTS.peak.date, 'ja'), FACTS.peak.performer || '1日の最多イベント'] }, en: { label: 'Busiest single day', unit: 'events', detail: [dayText(FACTS.peak.date, 'en'), FACTS.peak.performer || 'in one day'] } },
  artist: FACTS.artist && { value: FACTS.artist.events, ja: { label: 'いちばん会った人', unit: '件', detail: [FACTS.artist.name, `${FACTS.artist.dates.length}日会った`] }, en: { label: 'Most-seen artist', unit: 'events', detail: [FACTS.artist.name, `across ${FACTS.artist.dates.length} days`] } }
};
const placeOption = () => {
  if (!FACTS.places) return null;
  const { countries, prefectures, cities } = FACTS.places;
  const [list, ja, en] = countries.length > 1 ? [countries, 'か国・地域', 'countries/regions'] : prefectures.length > 1 ? [prefectures, '都道府県', 'prefectures'] : [cities, '市区町村', 'cities/towns'];
  return { value: list.length, ja: { label: '開催地の広がり', unit: ja, detail: ['確認できた', 'イベントの開催地'] }, en: { label: 'Places reached', unit: en, detail: ['from verified', 'event locations'] } };
};
OPTIONS.places = placeOption();
const STYLES = Object.fromEntries(Object.entries(OPTIONS).filter(([, option]) => option));
const refreshStandout = (attendance) => {
  STANDOUT = resolveStandoutType(attendance);
  if (!STANDOUT) return;
  for (const L of ['ja', 'en']) Object.assign(STYLES.type[L], { stat: STANDOUT[L].title, detail: [STANDOUT[L].sub] });
};
const DEFAULT_STYLE = ['type', 'streak', 'artist', 'day', ...Object.keys(STYLES)].find((key) => STYLES[key]) ?? '';

const factSentence = (L, style) => (STYLES[style] ? `${STYLES[style][L].stat ?? `${STYLES[style].value} ${STYLES[style][L].unit}`}, ${STYLES[style][L].detail.join(' ')}` : FACTS.moments[0].title);

SCENES.style = {
  say: (L) => {
    const s = STANDOUT;
    return `${s[L].title}. ${s[L].sub}. ${s.rows(L).map(([n, lines]) => `${n} ${lines.join(' ')}`).join('. ')}`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const f = ja ? 'jp' : 'num';
    const s = STANDOUT;
    const rows = s.rows(L);
    const height = 276 / rows.length;
    let out = field(C.blue) + txt(ja ? 'あなたのイベンタータイプ' : 'Your eventer type', 18, 84, 20, { max: 324 });
    out += stamp(b, m.items[0], 180, 162, fitted(s[L].title, 18, 108, 324, 112, [68, 56, 46, 38, 32], { f: faceOf(s[L].title), fill: C.white, middle: true }));
    out += fade(arrive(b, m.items[1], 0.5), rect(0, 228, W, 42, C.ink) + txt(s[L].sub, 18, 255, 16, { f: 'ui', fill: C.cyan, max: 324 }));
    rows.forEach(([value, lines], i) => {
      const y = 286 + i * height;
      const dark = i % 2 === 1;
      const ink = dark ? C.white : C.ink;
      const row = rect(0, y, W, height - 4, dark ? C.ink : C.cyan) + txt(value, 18, y + height / 2 + 22, 58, { f: 'num', fill: ink, max: 104 })
        + lines.map((line, k) => fitted(line, 132, y + height / 2 - 34 + k * 34, 212, 32, [22, 19, 16, 14, 12], { f: faceOf(line) === 'num' ? f : 'jp', fill: ink, middle: true })).join('');
      out += slide(arrive(b, spread([m.land - 0.6, m.settled - 0.6], rows.length, i)), i % 2 ? 390 : -390, 0, row);
    });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};

const placeList = () => {
  const { countries, prefectures, cities } = FACTS.places;
  const all = [...(countries.length > 1 ? countries : []), ...(prefectures.length > 1 ? prefectures : cities)];
  const list = [...(countries.length > 1 ? countries.slice(0, 4) : []), ...(prefectures.length > 1 ? prefectures : cities)].slice(0, 8);
  return { all, list, more: all.length - list.length };
};

SCENES.places = {
  say: (L) => {
    const p = FACTS.places;
    const ja = L === 'ja';
    return (ja ? '確認できた開催地: ' : 'Verified locations: ') + [[p.countries, ja ? 'か国・地域' : 'countries/regions'], [p.prefectures, ja ? '都道府県' : 'prefectures'], [p.cities, ja ? '市区町村' : 'cities/towns']].filter(([list]) => list.length).map(([list, unit]) => `${list.length} ${unit}`).join(', ') + `. ${p.located}/${p.total}${ja ? '件の所在地から' : ' events located'}` + spokenMore(placeList().more, 'places', L);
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
    out += txt(ja ? '確認できた開催地' : 'Verified locations', 18, 88, 30, { f: ja ? 'jp' : 'num', max: 324 });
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
