SCENES.weekday = {
  say: (L) => {
    const w = FACTS.weekday;
    const ja = L === 'ja';
    return `${ja ? `平日の登録${w.count}日、${w.events}件。祝日と12月29日から1月3日を除く` : `${w.count} ${plural(w.count, 'workday', 'workdays')}, ${w.events} ${plural(w.events, 'event', 'events')}. Excludes Japanese public holidays and December 29 to January 3`}. ${w.days.map((n, i) => `${(ja ? ['月曜', '火曜', '水曜', '木曜', '金曜'] : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])[i]} ${n}`).join(', ')}. ${w.shown.map((e) => `${dayText(e.date, L)}, ${e.title}${spokenMore(e.more, 'events', L)}`).join('. ')}${spokenMore(w.more, 'dates', L)}`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { count: total, days, shown, more } = FACTS.weekday;
    const height = 222 / shown.length;
    let out = field(C.blue);
    out += count(b, total, 78, 150, 120, { from: m.items[0], land: m.land, fill: C.white, max: 130 });
    out += block(ja ? ['日、平日も', '現場へ。'] : [plural(total, 'weekday', 'weekdays'), 'on the move.'], 156, 98, 30, 42, { f: ja ? 'jp' : 'num', max: 188 });
    out += rect(0, 166, W, 24, C.ink) + txt(ja ? '祝日・年末年始を除く平日（月〜金）' : 'Mon–Fri, excluding JP holidays & New Year', 18, 183, 13, { f: 'ui', max: 324 });
    days.forEach((n, i) => {
      const x = i * 72;
      const light = i % 2 === 0;
      const ink = light ? C.ink : C.white;
      const column = rect(x + 1, 192, 70, 142, light ? C.cyan : C.text) + txt((ja ? '月火水木金' : 'MTWTF')[i], x + 36, 228, 24, { f: ja ? 'jp' : 'num', fill: ink, anchor: 'middle' }) + txt(String(n), x + 36, 306, 68, { f: 'num', fill: ink, anchor: 'middle', max: 60 });
      out += slide(arrive(b, spread(m.items, 5, i)), 0, -360, column);
    });
    shown.forEach((event, i) => {
      const y = 336 + i * height;
      const ink = i % 2 ? C.white : C.ink;
      const row = rect(0, y, W, height - 2, i % 2 ? C.ink : C.page) + txt(dayText(event.date, L), 12, y + height / 2 + 6, 15, { f: ja ? 'ui' : 'num', fill: ink, max: 76 })
        + fitted(event.title, 94, y + 4, 254, height - (event.more ? 26 : 10), [20, 17, 14, 12], { fill: ink, middle: true })
        + (event.more ? txt(moreText(event.more, 'events', L), 348, y + height - 8, 12, { f: 'ui', fill: ink, anchor: 'end' }) : '');
      out += slide(arrive(b, spread([m.land - 0.4, m.settled - 0.5], shown.length, i)), i % 2 ? 390 : -390, 0, row);
    });
    out += rect(0, 558, W, 30, C.ink) + (more ? txt(moreText(more, 'dates', L), 342, 579, 16, { anchor: 'end' }) : '');
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
