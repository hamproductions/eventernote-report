let STANDOUT = resolveStandoutType(null);

const OPTIONS = {
  type: STANDOUT && { value: 0, ja: { label: 'イベンタータイプ', stat: STANDOUT.ja.title, unit: '', detail: [STANDOUT.ja.sub] }, en: { label: 'Fan type', stat: STANDOUT.en.title, unit: '', detail: [STANDOUT.en.sub] } },
  streak: FACTS.streak && { value: FACTS.streak.days, ja: { label: '最長連続参戦', unit: '日連続', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'ja')] }, en: { label: 'Longest streak', unit: 'day streak', detail: [spanText([FACTS.streak.start, FACTS.streak.end], 'en')] } },
  weekday: FACTS.weekday && { value: FACTS.weekday.count, ja: { label: '平日の参加日数', unit: '日', detail: ['平日のイベント参加', '祝日・年末年始を除く'] }, en: { label: 'Weekday event days', unit: plural(FACTS.weekday.count, 'day', 'days'), detail: ['excluding JP holidays', 'and New Year'] } },
  hops: FACTS.hops && { value: FACTS.hops.total, ja: { label: 'ハシゴした日', unit: '日', detail: ['1日に2会場以上', '回った日'] }, en: { label: 'Venue-hopping days', unit: 'days', detail: ['2+ venues', 'in one day'] } },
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

const drawOmaitsuEvidence = (b, L, m, ev, topY, availH) => {
  const ja = L === 'ja';
  const k = arrive(b, m.land - 0.5, 0.7);
  const ringR = 44;
  const ringCx = 78;
  const ringCy = topY + 62;
  const circ = 2 * Math.PI * ringR;
  const dash = circ * clamp(ev.attended / Math.max(1, ev.total), 0, 1) * k;
  const cardH = Math.min(availH, Math.max(256, availH - 8));
  let panel = rect(12, topY, W - 24, cardH, C.ink);
  panel += `<circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="${C.text}" stroke-width="10"/>`;
  panel += `<circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="${C.cyan}" stroke-width="10" stroke-dasharray="${n2(dash)} ${n2(circ)}" transform="rotate(-90 ${ringCx} ${ringCy})"/>`;
  panel += flat(`${ev.rate}%`, ringCx, ringCy + 11, 30, { f: 'num', fill: C.white, max: 68 });
  panel += fitted(ev.name, 140, topY + 18, 198, 52, [22, 19, 16, 14, 12], { f: faceOf(ev.name), fill: C.white, middle: true });
  panel += txt(ja ? '出演イベント参加率' : 'ATTENDANCE RATE', 140, topY + 86, 12, { f: 'ui', fill: C.cyan, max: 196 });

  const statsY = topY + 118;
  const stats = [
    [String(ev.attended), ja ? '参加' : 'Attended', C.cyan, C.ink],
    [String(ev.total), ja ? '開催' : 'Available', C.text, C.white],
    [String(ev.missed), ja ? '不参加' : 'Missed', C.text, C.page]
  ];
  const cellW = (W - 48) / 3;
  stats.forEach(([num, lbl, bg, fg], i) => {
    const sx = 20 + i * (cellW + 4);
    panel += rect(sx, statsY, cellW - 4, 58, bg);
    panel += flat(num, sx + (cellW - 4) / 2, statsY + 33, 28, { f: 'num', fill: fg, max: cellW - 14 });
    panel += txt(lbl, sx + (cellW - 4) / 2, statsY + 50, 11, { f: 'ui', fill: fg, anchor: 'middle', max: cellW - 10 });
  });

  const gridY = statsY + 72;
  const maxDots = ev.total;
  const filledDots = ev.attended;
  const cols = Math.min(30, Math.max(5, Math.ceil(Math.sqrt(maxDots * (W - 52) / Math.max(32, cardH - 218)))));
  const dotGap = 2;
  const gridRows = Math.ceil(maxDots / cols);
  const dotSize = Math.min(24, (W - 52 - (cols - 1) * dotGap) / cols, (cardH - 218 - (gridRows - 1) * dotGap) / gridRows);
  const totalGridW = cols * dotSize + (cols - 1) * dotGap;
  const gx0 = (W - totalGridW) / 2;
  if (dotSize < 2) {
    panel += rect(24, gridY, W - 48, 24, C.text);
    panel += rect(24, gridY, (W - 48) * ev.attended / ev.total * k, 24, C.cyan);
  } else panel += txt(ja ? '1マス＝1イベント' : '1 square = 1 event', 24, topY + cardH - 10, 11, { f: 'ui', fill: C.page, max: 308 });
  for (let i = 0; dotSize >= 2 && i < maxDots; i++) {
    if (i / maxDots > k) continue;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const fill = i < filledDots ? C.cyan : C.text;
    panel += rect(gx0 + col * (dotSize + dotGap), gridY + row * (dotSize + dotGap), dotSize, dotSize, fill);
  }
  return slide(k, 0, 32, panel);
};

SCENES.style = {
  say: (L) => {
    const s = STANDOUT;
    return `${s[L].title}. ${s[L].sub}. ${s.rows(L).map(([n, lines]) => `${n} ${lines.join(' ')}`).join('. ')}`;
  },
  draw: (b, L, { m, exit, height = H }) => {
    const ja = L === 'ja';
    const f = ja ? 'jp' : 'num';
    const s = STANDOUT;
    const extra = Math.max(0, height - H);
    const bodyTop = 278;
    const availH = Math.max(276, height - bodyTop - 24);
    let out = field(C.blue, height) + txt(ja ? 'あなたのイベンタータイプ' : 'Your fan type', 18, 84, 20, { max: 324 });
    out += stamp(b, m.items[0], 180, 162, fitted(s[L].title, 18, 108, 324, 112, [68, 56, 46, 38, 32], { f: faceOf(s[L].title), fill: C.white, middle: true }));
    out += fade(arrive(b, m.items[1], 0.5), rect(0, 228, W, 42, C.ink) + txt(s[L].sub, 18, 255, 16, { f: 'ui', fill: C.cyan, max: 324 }));
    if (s.evidence?.kind === 'omaitsu') {
      out += drawOmaitsuEvidence(b, L, m, s.evidence, bodyTop, availH);
    } else if (s.evidence?.kind === 'dd') {
      const artists = s.evidence.artists.slice(0, 5);
      const rowH = (availH - 26) / artists.length;
      artists.forEach((artist, i) => {
        const y = bodyTop + i * rowH;
        const k = arrive(b, m.land + i * .18, .5);
        let row = rect(12, y, 336, rowH - 6, C.ink);
        row += fitted(artist.name, 24, y + 8, 240, 28, [22, 19, 16, 14, 12], { fill: C.white });
        row += txt(`${artist.events}${ja ? '件' : ''}`, 336, y + 30, 22, { fill: C.cyan, anchor: 'end', max: 64 });
        row += rect(24, y + rowH - 19, 312, 5, C.text) + rect(24, y + rowH - 19, 312 * artist.events / Math.max(1, artists[0].events) * k, 5, C.cyan);
        out += slide(k, i % 2 ? 360 : -360, 0, row);
      });
      out += txt(ja ? `出演イベント数 · ${s.evidence.artists.length}組中${artists.length}組を表示` : `Events featuring each artist · ${artists.length} of ${s.evidence.artists.length} shown`, 18, height - 28, 11, { f: 'ui', fill: C.white, max: 324 });
    } else {
      const rows = s.rows(L);
      const rowH = Math.min(168, availH / rows.length);
      rows.forEach(([value, lines], i) => {
        const y = bodyTop + i * rowH;
        const dark = i % 2 === 1;
        const ink = dark ? C.white : C.ink;
        const row = rect(0, y, W, rowH - 6, dark ? C.ink : C.cyan) + txt(value, 18, y + rowH / 2 + 22, 58, { f: 'num', fill: ink, max: 104 })
          + lines.map((line, k) => fitted(line, 132, y + rowH / 2 - 34 + k * 34, 212, 32, [22, 19, 16, 14, 12], { f: faceOf(line) === 'num' ? f : 'jp', fill: ink, middle: true })).join('');
        out += slide(arrive(b, spread([m.land - 0.6, m.settled - 0.6], rows.length, i)), i % 2 ? 390 : -390, 0, row);
      });
    }
    return field(C.ink, height) + squash(1, 1 - exit, out);
  }
};

const placeList = () => {
  const { countries, prefectures, cities } = FACTS.places;
  const all = [...(countries.length > 1 ? countries : []), ...(prefectures.length > 1 ? prefectures : cities)];
  const list = all;
  return { all, list, more: all.length - list.length };
};

SCENES.places = {
  say: (L) => {
    const p = FACTS.places;
    const ja = L === 'ja';
    return (ja ? '確認できた開催地: ' : 'Verified locations: ') + [[p.countries, ja ? 'か国・地域' : 'countries/regions'], [p.prefectures, ja ? '都道府県' : 'prefectures'], [p.cities, ja ? '市区町村' : 'cities/towns']].filter(([list]) => list.length).map(([list, unit]) => `${list.length} ${unit}`).join(', ') + `. ${p.located}/${p.total}${ja ? '件の所在地から' : ' events located'}` + spokenMore(placeList().more, 'places', L);
  },
  draw: (b, L, { m, exit, height }) => {
    const ja = L === 'ja';
    const p = FACTS.places;
    const visited = new Map(p.prefectures.map(place => [place.name, place]));
    let out = field(C.blue, height);
    out += txt(ja ? '今年の現場マップ' : 'Your year on the map', 18, 86, 28, { max: 324 });
    out += flat(String(p.prefectures.length), 52, 154, 76) + txt(ja ? '都道府県' : 'prefectures', 102, 146, 20);
    const shapes = JAPAN_MAP.map((pref, i) => {
      const place = visited.get(pref.name);
      const k = arrive(b, place ? spread(m.items, p.prefectures.length, p.prefectures.indexOf(place)) : .2, .45);
      return `<path data-prefecture="${escapeXml(pref.name)}" data-visited="${Boolean(place)}" d="${pref.d}" fill="${place ? C.cyan : C.ink}" opacity="${place ? .3 + .7 * k : .35}" stroke="${C.blue}" stroke-width="5"><title>${escapeXml(ja ? pref.name : PREFECTURES[pref.name])}${place ? `: ${place.dates}${ja ? '日' : ' dates'}` : ''}</title></path>`;
    }).join('');
    out += group('translate(12 184) scale(.168)', shapes);
    placeList().all.forEach((place, i) => {
      const x = i % 2 ? 190 : 18;
      const y = 550 + Math.floor(i / 2) * 36;
      const name = p.countries.includes(place) ? countryName(place.name, L) : ja ? place.name : PREFECTURES[place.name] ?? place.name;
      out += fade(arrive(b, m.land + i * .04, .3), txt(name, x, y, 16, { max: 110 }) + txt(`${place.dates}${ja ? '日' : 'd'}`, x + 148, y, 15, { fill: C.cyan, anchor: 'end' }));
    });
    const coverage = `${p.located}/${p.total} (${Math.round(p.located / p.total * 100)}%)`;
    out += txt(ja ? `住所を確認できたイベント ${coverage}` : `Events with verified addresses ${coverage}`, 18, height - 12, 12, { f: 'ui', max: 324 });
    return fade(1 - exit, out);
  }
};
