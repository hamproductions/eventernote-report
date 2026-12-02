SCENES.multi = {
  say: (L) => {
    const { date, total, more, places } = FACTS.rooms;
    const ja = L === 'ja';
    const extra = (n) => spokenMore(n, 'events', L);
    return `${dayText(date, L)}: ${ja ? `1日で${total}会場をハシゴ` : `${total} venues in one day`}. ${places.map((p) => `${p.name}, ${p.title}${extra(p.more)}`).join('. ')}${spokenMore(more, 'listings', L)}`;
  },
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const { date, total, more, places } = FACTS.rooms;
    const open = arrive(b, 0, 0.7);
    let out = field(C.ink);
    out += txt(dayText(date, L), 18, 92, 40, { f: ja ? 'jp' : 'num', fill: C.cyan, max: more ? 160 : 324 });

    out += txt(ja ? `1日で最多${total}会場${FACTS.rooms.tieCount > 1 ? ` · 同率${FACTS.rooms.tieCount}日` : ''}` : `${total} venues in one day${FACTS.rooms.tieCount > 1 ? ` · ${FACTS.rooms.tieCount} tied dates` : ''}`, 18, 136, ja ? 20 : 22, { f: ja ? 'jp' : 'num', max: 324 });
    layout.rows.forEach((row, i) => {
      const { y, height, lines, venueLines, fontSize } = row;
      const textTop = y + (height - lines.length * fontSize * 1.4 - venueLines.length * 16.8) / 2;
      const ink = i % 2 ? C.white : C.ink;
      let panel = rect(0, y, W, height - 2, i % 2 ? C.ink : C.cyan);
      panel += block(lines, 18, textTop + fontSize, fontSize, fontSize * 1.4, { f: 'ui', fill: ink });
      panel += block(venueLines, 18, textTop + lines.length * fontSize * 1.4 + 12, 12, 16.8, { f: 'ui', fill: ink, opacity: .75 });
      out += slide(arrive(b, spread(m.items, layout.rows.length, i)), i % 2 ? 390 : -390, 0, panel);
    });
    return field(C.ink) + squash(1 - exit, open, out);
  }
};
