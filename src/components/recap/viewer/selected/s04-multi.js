SCENES.multi = {
  say: (L) => {
    const { date, total, more, places } = FACTS.rooms;
    const ja = L === 'ja';
    const extra = (n) => spokenMore(n, 'events', L);
    return `${dayText(date, L)}: ${ja ? `1日で${total}会場をハシゴ` : `Day you hashigo'd: ${total} venues in one day`}. ${places.map((p) => `${p.name}, ${p.title}${extra(p.more)}`).join('. ')}${spokenMore(more, 'listings', L)}`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { date, total, more, places } = FACTS.rooms;
    const open = arrive(b, 0, 0.7);
    let out = field(C.ink);
    out += txt(dayText(date, L), 18, 92, 40, { f: ja ? 'jp' : 'num', fill: C.cyan, max: more ? 160 : 324 });
    if (more) out += txt(moreText(more, 'listings', L), 342, 90, 17, { anchor: 'end' });
    out += txt(ja ? `いちばんハシゴした日 · 1日で${total}会場` : `Day you hashigo'd · ${total} venues in one day`, 18, 136, ja ? 20 : 22, { f: ja ? 'jp' : 'num', max: 324 });
    places.forEach((place, i) => {
      const y = 156 + i * 218;
      const ink = i ? C.white : C.ink;
      let panel = rect(0, y, W, 210, i ? C.blue : C.cyan);
      if (i) panel += rect(0, y + 116, W, 94, C.ink);
      panel += fitted(place.name, 18, y + 14, 324, 100, [42, 36, 30, 25, 20], { fill: ink });
      panel += fitted(place.title, 18, y + 124, 324, place.more ? 58 : 76, [20, 17, 14, 12], { f: 'ui', fill: ink });
      if (place.more) panel += txt(moreText(place.more, 'events', L), 342, y + 201, 15, { fill: ink, anchor: 'end' });
      out += slide(arrive(b, spread([m.items[0], m.land - 0.6], 2, i)), i ? 390 : -390, 0, panel);
    });
    return field(C.ink) + squash(1 - exit, open, out);
  }
};
