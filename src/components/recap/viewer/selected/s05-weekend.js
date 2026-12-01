SCENES.weekend = {
  say: (L) => `${FACTS.hops.total} ${L === 'ja' ? '日に掲載会場2件以上' : 'dates with two or more venue listings'}. ${FACTS.hops.shown.map((h) => `${dayText(h.date, L)}: ${h.places.map((p) => p.name).join(', ')}${h.more ? (L === 'ja' ? `、ほか${h.more}件` : `, ${h.more} more`) : ''}`).join('. ')}${FACTS.hops.more ? (L === 'ja' ? `。ほか${FACTS.hops.more}日` : `. ${FACTS.hops.more} more ${plural(FACTS.hops.more, 'date', 'dates')}`) : ''}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { total, shown, more } = FACTS.hops;
    const height = (more ? 404 : 428) / shown.length;
    let out = field(C.blue);
    out += count(b, total, 62, 142, 110, { from: m.items[0], land: m.land, fill: C.white, max: 100 });
    out += block(ja ? ['日、現場を', 'ハシゴした。'] : ['hashigo days', 'across venues.'], 126, 98, ja ? 30 : 32, 42, { f: ja ? 'jp' : 'num', max: 216 });
    shown.forEach((hop, i) => {
      const y = 160 + i * height;
      const ink = i % 2 ? C.white : C.ink;
      let row = rect(0, y, W, height - 2, i % 2 ? C.ink : C.page) + txt(dayText(hop.date, L), 12, y + height / 2 + 7, 19, { f: ja ? 'jp' : 'num', fill: ink, max: 88 });
      if (hop.more) row += txt(ja ? `ほか${hop.more}件` : `+${hop.more} more`, 12, y + height / 2 + 28, 14, { fill: ink, max: 88 });
      hop.places.forEach((place, k) => {
        row += fitted(place.name, 112, y + 6 + k * (height / 2 - 4), 236, height / 2 - 8, [19, 16, 14, 12], { fill: ink, middle: true });
      });
      out += slide(arrive(b, spread(m.items, shown.length, i)), i % 2 ? 390 : -390, 0, row);
    });
    if (more) out += rect(0, 564, W, 28, C.ink) + txt(ja ? `ほか${more}日` : `+${more} more ${plural(more, 'date', 'dates')}`, 18, 583, 14, { f: 'ui', fill: C.cyan, max: 324 });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
