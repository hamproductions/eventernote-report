const lineupRows = () => {
  const tiers = [...new Set(FACTS.lineup.map((a) => a.events))].map((events) => ({ events, names: FACTS.lineup.filter((a) => a.events === events).map((a) => a.name) }));
  return tiers.flatMap((tier, rank) => {
    const per = 1;
    return Array.from({ length: Math.ceil(tier.names.length / per) }, (_, i) => ({ rank, events: tier.events, first: i === 0, names: tier.names.slice(i * per, i * per + per) }));
  });
};

SCENES.lineup = {
  say: (L) => (L === 'ja' ? `掲載の多かった出演者: ${FACTS.lineup.map((a) => `${a.name} ${a.events}件`).join('、')}` : `Most listed performers: ${FACTS.lineup.map((a) => `${a.name} ${a.events}`).join(', ')}`),
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const rows = lineupRows().map((row) => {
      const size = [44, 36, 28][row.rank] ?? 26;
      const room = row.names.length === 1 ? 292 : 140;
      return { ...row, size, names: row.names.map((name) => wrap(name, size, room, 'jp')) };
    });
    const heights = rows.map((row) => Math.max(...row.names.map((lines) => lines.length)) * row.size * 1.15 + 12);
    const natural = heights.reduce((sum, h) => sum + h, 0);
    const split = FACTS.favSplit;
    const topY = split ? 136 : 108;
    const availH = 584 - topY;
    const squeeze = Math.min(1, availH / natural);
    const spare = Math.max(0, availH - natural) / rows.length;
    let out = field(C.blue);
    out += flat(ja ? `${FACTS.year} 今年のラインナップ` : `Your ${FACTS.year} lineup`, 180, 92, ja ? 26 : 36, { max: 324 });
    if (split) {
      const parts = ja
        ? [`お気に入り出演 ${split.withFav}件`, `その他 ${split.withoutFav}件`, ...(split.unknown ? [`不明 ${split.unknown}件`] : [])]
        : [`With favorites ${split.withFav}`, `Other ${split.withoutFav}`, ...(split.unknown ? [`Unknown ${split.unknown}`] : [])];
      out += rect(12, 102, W - 24, 26, C.ink) + txt(parts.join(' · '), 180, 119, 12, { f: 'ui', fill: C.cyan, anchor: 'middle', max: 320 });
    }
    let y = topY;
    let index = 0;
    rows.forEach((row, r) => {
      const height = heights[r] * squeeze + spare;
      const size = row.size * squeeze;
      const fill = [C.ink, C.cyan, C.text][row.rank] ?? (row.rank % 2 ? C.ink : C.text);
      let band = rect(0, y + 1, W, height - 2, fill);
      row.names.forEach((lines, i) => {
        const at = spread(m.items, FACTS.lineup.length, FACTS.lineup.length - 1 - index++);
        const x = row.names.length === 1 ? 170 : 92 + i * 156;
        const top = y + (height - lines.length * size * 1.15) / 2 + size * 0.96;
        band += stamp(b, at, x, y + height / 2, block(lines, x, top, size, size * 1.15, { f: 'jp', anchor: 'middle', fill: row.rank === 1 ? C.ink : C.white }));
      });
      if (row.first) band += txt(String(row.events), 342, y + 17, 14, { f: 'num', fill: row.rank === 1 ? C.ink : C.cyan, anchor: 'end' });
      out += slide(arrive(b, r * 0.12), (r % 2 ? 1 : -1) * 380, 0, band);
      y += height;
    });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
