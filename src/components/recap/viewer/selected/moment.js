const NEEDS = { intro: 'heatmap', artist: 'artist', day: 'peak', multi: 'rooms', weekend: 'hops', week: 'week', venue: 'venue', gap: 'roam', month: 'month', lineup: 'lineup', style: 'type' };

const MOMENT_ANGLES = {
  intro: { en: 'On your log', ja: 'イベノから', hero: 'title' },
  artist: { en: 'On the bill', ja: '出演者', hero: 'people' },
  day: { en: 'The date', ja: 'この日', hero: 'date' },
  multi: { en: 'The venue', ja: '会場', hero: 'venue' },
  weekend: { en: 'The day of the week', ja: '曜日', hero: 'weekday' },
  week: { en: 'On the calendar', ja: 'カレンダーから', hero: 'date' },
  venue: { en: 'Where it was listed', ja: '記録の会場', hero: 'venue' },
  gap: { en: 'The bill', ja: '出演者欄', hero: 'people' },
  month: { en: 'The month', ja: 'この月', hero: 'month' },
  lineup: { en: 'From the lineup', ja: 'ラインナップから', hero: 'people' },
  style: { en: 'Also on your log', ja: 'この記録も', hero: 'title' }
};

const momentFor = (slot) => FACTS.moments[Object.keys(MOMENT_ANGLES).indexOf(slot) % FACTS.moments.length];

const heroOf = (slot) => {
  const { hero } = MOMENT_ANGLES[slot];
  const { performers, venue } = momentFor(slot);
  if (hero === 'people' && !performers.length && slot !== 'artist') return 'title';
  return hero === 'venue' && !venue && slot !== 'multi' ? 'title' : hero;
};

const momentMore = (L, slot) => (heroOf(slot) === 'people' ? moreText(Math.max(0, momentFor(slot).performers.length - 5), 'performers', L) : '');

const momentAngle = (L, slot) => [momentMore(L, slot), heroOf(slot) === MOMENT_ANGLES[slot].hero ? MOMENT_ANGLES[slot][L] : L === 'ja' ? 'イベント記録から' : 'From your event log'].filter(Boolean).reverse().join(' ');

const momentHero = (L, hero, slot) => {
  const { title, date, venue, performers } = momentFor(slot);
  const ja = L === 'ja';
  return {
    title,
    people: performers.length ? performers.slice(0, 5).join(ja ? '、' : ', ') : ja ? '出演者情報なし' : 'Performers not listed',
    date: dayText(date, L),
    venue: venue || (ja ? '会場情報なし' : 'Venue not listed'),
    weekday: weekday(date, L),
    month: monthName(Number(date.slice(5, 7)), L)
  }[hero];
};

const MOMENT_BACK = { intro: 'strips', artist: 'sign', day: 'columns', multi: 'panels', weekend: 'seam', week: 'week', venue: 'sign', gap: 'seam', month: 'month', lineup: 'bands', style: 'panel' };
const bigType = (text, x, y, w, h, o = {}) => fitted(text, x, y, w, h, [104, 84, 64, 48, 38, 30, 24, 20], { f: faceOf(text), ...o });
const smallType = (text, x, y, w, h, o = {}) => fitted(text, x, y, w, h, [30, 24, 20, 17, 14, 12], o);

const MOMENT_LAYOUTS = {
  strips: ({ b, m, angle, hero, foot }) => {
    const { size, lines } = fit(hero, 324, 400, [64, 54, 46, 38, 32, 26, 20]);
    const height = 400 / lines.length;
    let out = field(C.blue) + txt(angle, 18, 96, 30, { max: 324 });
    lines.forEach((line, i) => {
      const y = 118 + i * height;
      out += slide(arrive(b, spread([0.3, m.land ?? m.settled], lines.length, i)), i % 2 ? 390 : -390, 0, rect(0, y, W, height - 2, i % 2 ? C.ink : C.cyan) + txt(line, 18, y + height / 2 + size * 0.36, size, { fill: i % 2 ? C.white : C.ink }));
    });
    return out + slide(arrive(b, m.settled - 0.8), 0, 130, txt(foot, 18, 560, 30, { max: 324 }));
  },
  sign: ({ b, m, angle, hero, people, kind, foot }) => {
    const lead = kind === 'people' ? people[0] ?? hero : hero;
    const chars = [...lead].length <= 8 ? [...lead] : [];
    const step = 524 / Math.max(1, chars.length);
    const wide = chars.length ? 228 : W;
    const rest = kind === 'people' ? people.slice(1, 5) : [];
    let out = field(C.blue) + (chars.length ? rect(0, 48, wide, 84, C.ink) : '') + smallType(angle, 18, 64, wide - 30, 60, {});
    chars.forEach((ch, i) => {
      const y = 60 + (i + 0.5) * step;
      const size = Math.min(124, step);
      out += stamp(b, 0.3 + i * 0.3, 294, y, txt(ch, 294, y + size * 0.38, size, { anchor: 'middle' }));
    });
    if (!chars.length) out += stamp(b, m.land ?? m.settled, 180, 220, bigType(lead, 18, 118, 324, 210));
    rest.forEach((name, i) => {
      out += slide(arrive(b, 1.5 + i * 0.4), -240, 0, rect(0, 142 + i * 48, wide, 44, i % 2 ? C.ink : C.cyan) + fitted(name, 18, 150 + i * 48, wide - 28, 32, [22, 18, 15, 12], { fill: i % 2 ? C.white : C.ink }));
    });
    return out + slide(arrive(b, m.settled - 0.8), -390, 0, rect(0, 354, wide, 234, C.ink) + smallType(foot, 18, 372, wide - 30, 200));
  },
  columns: ({ b, m, L, date, foot }) => {
    const parts = [monthName(Number(date.slice(5, 7)), L), L === 'ja' ? `${Number(date.slice(8))}日` : String(Number(date.slice(8)))];
    let out = field(C.ink);
    parts.forEach((part, i) => {
      out += slide(arrive(b, spread([0.5, m.land ?? m.settled], 2, i) - 0.3), 0, -640, rect(i * 180 + 1, 48, 178, 340, i ? C.blue : C.cyan) + flat(part, i * 180 + 90, 264, Math.min(136, 150 / measure(part, 1, faceOf(part))), { fill: i ? C.white : C.ink }));
    });
    return out + slide(arrive(b, m.settled - 0.8), -390, 0, rect(0, 388, W, 200, C.ink) + smallType(foot, 18, 412, 324, 160));
  },
  panels: ({ b, m, angle, hero, foot }) => {
    let out = field(C.ink) + txt(angle, 18, 96, 34, { fill: C.cyan, max: 324 });
    out += slide(arrive(b, 0.8), -390, 0, rect(0, 118, W, 254, C.cyan) + bigType(hero, 18, 136, 324, 220, { fill: C.ink }));
    return out + slide(arrive(b, (m.land ?? m.settled) - 0.5), 390, 0, rect(0, 378, W, 210, C.white) + smallType(foot, 18, 396, 324, 176, { fill: C.ink }));
  },
  seam: ({ b, m, angle, hero, foot, when }) => {
    const open = easeInOut(seg(b, 0.6, m.land ?? m.settled));
    const half = 110 * open;
    const lift = (1 - open) * 110;
    const solo = foot === when;
    const middle = rect(0, 210, W, 220, C.white) + (solo ? bigType(hero, 18, 228, 324, 184, { fill: C.ink }) : smallType(foot, 18, 228, 324, 184, { fill: C.ink }));
    const top = rect(0, -110, W, 320, C.text) + (solo ? bigType(angle, 18, 72, 324, 124) : txt(angle, 18, 82, 20, { fill: C.cyan, max: 324 }) + bigType(hero, 18, 94, 324, 108));
    const low = rect(0, 430, W, 320, C.blue) + txt(when, 18, 536, 76, { f: faceOf(when), max: 324 });
    return field(C.ink) + `<clipPath id="moment"><rect x="0" y="${n2(320 - half)}" width="360" height="${n2(half * 2)}"/></clipPath><g clip-path="url(#moment)">${middle}</g>${group(`translate(0 ${n2(lift)})`, top)}${group(`translate(0 ${n2(-lift)})`, low)}`;
  },
  week: ({ b, m, L, date, foot, when }) => {
    const monday = addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
    let out = field(C.ink) + txt(when, 18, 118, 60, { f: faceOf(when), fill: C.cyan, max: 324 });
    for (let i = 0; i < 7; i++) {
      const iso = addDays(monday, i);
      const hit = iso === date;
      const x = 12 + i * 48;
      out += slide(arrive(b, hit ? (m.land ?? m.settled) - 0.5 : 0.4 + i * 0.25), 0, -420, rect(x, 144, 46, 230, hit ? C.cyan : C.text) + txt(String(Number(iso.slice(8))), x + 23, 212, 30, { f: 'num', anchor: 'middle', fill: hit ? C.ink : C.white }) + txt((L === 'ja' ? '月火水木金土日' : 'MTWTFSS')[i], x + 23, 240, 16, { anchor: 'middle', fill: hit ? C.ink : C.white }));
    }
    return out + slide(arrive(b, m.settled - 0.8), 0, 220, rect(0, 388, W, 200, C.white) + smallType(foot, 18, 404, 324, 168, { fill: C.ink }));
  },
  month: ({ b, m, hero, foot, when }) => field(C.blue) + stamp(b, m.land ?? m.settled, 180, 180, txt(hero, 18, 208, 160, { f: faceOf(hero), max: 324 }))
    + slide(arrive(b, 0.8), -390, 0, rect(0, 270, W, 70, C.ink) + txt(when, 18, 318, 38, { f: faceOf(when), fill: C.cyan, max: 324 }))
    + slide(arrive(b, 2), 390, 0, rect(0, 342, W, 246, C.page) + smallType(foot, 18, 362, 324, 208, { fill: C.ink })),
  bands: ({ b, m, angle, hero, people, foot }) => {
    const rows = people.length ? people.slice(0, 5) : [hero];
    const height = 330 / rows.length;
    let out = field(C.blue) + txt(angle, 18, 98, 34, { max: 324 });
    rows.forEach((name, i) => {
      const y = 118 + i * height;
      out += slide(arrive(b, spread([0.5, m.land ?? m.settled], rows.length, i)), i % 2 ? 390 : -390, 0, rect(0, y, W, height - 2, [C.ink, C.cyan, C.text][i % 3]) + fitted(name, 18, y + 10, 324, height - 18, [52, 42, 34, 28, 22, 18, 15, 12], { fill: i % 3 === 1 ? C.ink : C.white, middle: true }));
    });
    return out + slide(arrive(b, m.settled - 0.8), 0, 160, rect(0, 450, W, 138, C.white) + smallType(foot, 18, 464, 324, 112, { fill: C.ink }));
  },
  panel: ({ b, m, angle, hero, foot }) => field(C.blue) + stamp(b, m.items[0], 180, 180, bigType(angle, 18, 72, 324, 200))
    + slide(arrive(b, (m.land ?? m.settled) - 0.5), 0, 340, rect(0, 290, W, 350, C.page) + smallType(hero, 18, 312, 324, 200, { fill: C.ink }) + txt(foot, 18, 566, 30, { fill: C.ink, max: 324 }))
};

const MOMENT = {
  say: (L, style, slot) => `${momentAngle(L, slot)}: ${momentHero(L, heroOf(slot), slot)}. ${momentFor(slot).title}`,
  draw: (b, L, { m, exit, slot }) => {
    const moment = momentFor(slot);
    const kind = heroOf(slot);
    const when = dayText(moment.date, L);
    const people = kind === 'people' ? moment.performers : [];
    const foot = kind === 'title' ? when : moment.title;
    const out = MOMENT_LAYOUTS[MOMENT_BACK[slot]]({ b, m, L, kind, when, people, foot, date: moment.date, angle: momentAngle(L, slot), hero: momentHero(L, kind, slot) });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
