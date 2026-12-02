const lineupRows = () => {
  const tiers = [...new Set(FACTS.lineup.map((a) => a.events))].map((events) => ({ events, names: FACTS.lineup.filter((a) => a.events === events).map((a) => a.name) }));
  return tiers.flatMap((tier, rank) => tier.names.map((name, i) => {
    const maximum = [44, 36, 28][rank] ?? 26;
    const sizes = [...new Set([maximum, ...[36, 28, 24, 20].filter(size => size < maximum)])];
    const size = sizes.find(size => wrap(name, size, 260, 'jp').length <= 2) ?? sizes.at(-1);
    const lines = wrap(name, size, 260, 'jp');
    return { rank, events: tier.events, first: i === 0, names: [name], lines: [lines], size, height: lines.length * size * 1.15 + 16 };
  }));
};

SCENES.lineup = {
  say: (L) => (L === 'ja' ? `掲載の多かった出演者: ${FACTS.lineup.map((a) => `${a.name} ${a.events}件`).join('、')}` : `Most listed performers: ${FACTS.lineup.map((a) => `${a.name} ${a.events}`).join(', ')}`),
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const rows = lineupRows();
    const topY = 108;
    let out = field(C.blue);
    out += flat(ja ? `${FACTS.year} 今年のTOP 50` : `Your ${FACTS.year} TOP 50`, 180, 92, ja ? 26 : 36, { max: 324 });
    let y = topY;
    let index = 0;
    rows.forEach((row, r) => {
      const height = row.height;
      const size = row.size;
      const fill = row.rank % 2 ? C.text : C.ink;
      let band = rect(0, y + 1, W, height - 2, fill);
      row.lines.forEach((lines, i) => {
        const at = spread(m.items, FACTS.lineup.length, FACTS.lineup.length - 1 - index++);
        const x = row.names.length === 1 ? 180 : 92 + i * 156;
        const top = y + (height - lines.length * size * 1.15) / 2 + size * 0.96;
        band += stamp(b, at, x, y + height / 2, block(lines, x, top, size, size * 1.15, { f: 'jp', anchor: 'middle', fill: C.white }));
      });
      band += txt(String(1 + FACTS.artistRanking.filter(artist => artist.events > row.events).length), 12, y + 17, 12, { f: 'num', fill: C.cyan });
      band += txt(String(row.events), 342, y + 17, 14, { f: 'num', fill: C.cyan, anchor: 'end' });
      out += slide(arrive(b, r * 0.12), (r % 2 ? 1 : -1) * 380, 0, band);
      y += height;
    });
    if (FACTS.lineupTied) out += rect(0, y, W, 36, C.ink) + txt(ja ? `50組を表示・最終行と同数はほか${FACTS.lineupTied}組` : `50 shown · ${FACTS.lineupTied} others tied at the cutoff`, 18, y + 24, 12, { f: 'ui', fill: C.cyan, max: 324 });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
