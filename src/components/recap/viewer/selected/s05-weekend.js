SCENES.weekend = {
  say: (L) => `${FACTS.hops.total} ${L === 'ja' ? '日、現場をハシゴした' : 'days across multiple venues'}. ${FACTS.hops.shown.map(hop => `${dayText(hop.date, L)}: ${hop.places.flatMap(place => place.events.map(event => `${event.title}, ${place.name}`)).join('. ')}`).join('. ')}`,
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const { total, shown, more } = FACTS.hops;

    let out = field(C.blue, layout.bottom + 24);
    out += count(b, total, 62, 142, 110, { from: m.items[0], land: m.land, fill: C.white, max: 100 });
    out += block(ja ? ['日、会場を', 'ハシゴした。'] : ['multi-venue', 'days'], 126, 98, ja ? 30 : 32, 42, { f: ja ? 'jp' : 'num', max: 216 });
    shown.forEach((hop, i) => {
      const { y, height } = layout.rows[i];
      const ink = i % 2 ? C.white : C.ink;
      let row = rect(0, y, W, height - 2, i % 2 ? C.ink : C.page) + txt(dayText(hop.date, L), 12, y + height / 2 + 7, 19, { f: ja ? 'jp' : 'num', fill: ink, max: 88 });
      layout.rows[i].sessions.forEach((session, k) => {
        if (k) row += path(`M112 ${session.y}h236`, 'none', `stroke="${ink}" stroke-opacity=".2"`);
        row += block(session.lines, 112, session.y + session.fontSize + 6, session.fontSize, session.fontSize * 1.4, { f: 'ui', fill: ink });
        row += block(session.venueLines, 112, session.y + session.fontSize + 6 + session.lines.length * session.fontSize * 1.4, 12, 16.8, { f: 'ui', fill: ink, opacity: .7 });
      });
      out += slide(arrive(b, spread(m.items, shown.length, i)), i % 2 ? 390 : -390, 0, row);
    });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
