SCENES.week = {
  say: (L) => `${spanText(FACTS.week.dates, L)}: ${FACTS.week.venues} ${L === 'ja' ? '件の掲載会場' : 'venue listings'}. ${FACTS.week.stops.map((s) => `${dayText(s.date, L)}, ${s.name}`).join('. ')}${FACTS.week.more ? (L === 'ja' ? `。ほか掲載会場${FACTS.week.more}件` : `. ${FACTS.week.more} more ${plural(FACTS.week.more, 'venue listing', 'venue listings')}`) : ''}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { dates, venues, stops, more } = FACTS.week;
    const height = (more ? 394 : 416) / stops.length;
    let out = field(C.ink);
    out += count(b, venues, 62, 142, 110, { from: m.items[0], land: m.land, fill: C.cyan, max: 100 });
    out += fitted(ja ? '最多会場の7日間' : 'Most venues in 7 days', 126, 68, 216, 40, [30, 26, 22, 19, 17], { f: ja ? 'jp' : 'num', middle: true });
    out += txt(ja ? '会場' : 'venues', 62, 160, 16, { f: 'ui', fill: C.cyan, anchor: 'middle' });
    out += txt(spanText(dates, L), 126, 138, 22, { f: ja ? 'jp' : 'num', fill: C.cyan, max: 216 });
    stops.forEach((stop, i) => {
      const y = 170 + i * height;
      const same = i > 0 && stops[i - 1].date === stop.date;
      const row = rect(104, y, 256, height - 4, i % 2 ? C.cyan : C.text) + (same ? '' : txt(dayText(stop.date, L), 12, y + 24, 18, { f: ja ? 'jp' : 'num', fill: C.cyan, max: 86 }))
        + fitted(stop.name, 116, y + 6, 232, height - 14, [24, 20, 17, 14, 12], { fill: i % 2 ? C.ink : C.white, middle: true });
      out += slide(arrive(b, spread(m.items, stops.length, i)), 300, 0, row);
    });
    if (more) out += txt(moreText(more, 'listings', L), 116, 582, 14, { f: 'ui', fill: C.cyan, max: 232 });
    return out + (exit ? rect(0, 48, W, H * exit, C.blue) : '');
  }
};
