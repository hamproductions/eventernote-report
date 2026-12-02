SCENES.busiestWeekend = {
  say: (L) => {
    const w = FACTS.busiestWeekend;
    const ja = L === 'ja';
    return `${ja ? 'いちばん濃かった週末' : 'Busiest weekend'}: ${spanText([w.sat, w.sun], L)}, ${w.count} ${ja ? '件のイベント' : 'events'}. ${w.strips.map((s) => `${dayText(s.date, L)} ${s.title}`).join('. ')}${spokenMore(w.more, 'events', L)}`;
  },
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const w = FACTS.busiestWeekend;
    const satItems = w.strips.filter((s) => s.date === w.sat);
    const sunItems = w.strips.filter((s) => s.date === w.sun);
    const cols = [
      { day: w.sat, tag: ja ? '土' : 'SAT', items: satItems, bg: C.cyan, ink: C.ink, x: 12 },
      { day: w.sun, tag: ja ? '日' : 'SUN', items: sunItems, bg: C.blue, ink: C.white, x: 184 }
    ];
    let out = field(C.ink);
    out += fade(arrive(b, 0, 0.5), txt(ja ? `いちばん濃かった週末（土日）${FACTS.busiestWeekend.tieCount > 1 ? ` · 同率${FACTS.busiestWeekend.tieCount}` : ''}` : `YOUR BUSIEST WEEKEND${FACTS.busiestWeekend.tieCount > 1 ? ` · ${FACTS.busiestWeekend.tieCount} TIED` : ''}`, 18, 82, 13.5, { f: 'ui', fill: C.cyan, max: 324 }));
    out += fade(arrive(b, 0.4, 0.5), txt(spanText([w.sat, w.sun], L), 18, 126, 32, { f: ja ? 'jp' : 'num', fill: C.white, max: 216 }));
    out += stamp(b, m.land, 294, 108, flat(String(w.count), 312, 132, 68, { anchor: 'end', fill: C.white, max: 88 }) + txt(ja ? '件' : 'x', 316, 130, 20, { f: ja ? 'jp' : 'num', fill: C.cyan }));
    out += fade(arrive(b, 0.8, 0.5), rect(0, 150, W, 28, C.text) + txt(ja ? `土日で${w.count}件のイベント` : `${w.count} events across Sat–Sun`, 18, 169, 13.5, { f: 'ui', fill: C.white, max: 324 }));
    cols.forEach((col, c) => {
      const k = arrive(b, spread(m.items, 2, c), 0.55);
      let deck = rect(col.x, 192, 164, layout.bottom - 192, col.bg);
      deck += txt(col.tag, col.x + 12, 226, 26, { f: ja ? 'jp' : 'num', fill: col.ink });
      deck += txt(dayText(col.day, L), col.x + 152, 224, 13, { f: ja ? 'ui' : 'num', fill: col.ink, anchor: 'end', max: 96 });
      deck += rect(col.x + 12, 238, 140, 2, col.ink);
      const list = col.items.length ? col.items : [{ title: ja ? '記録なし' : 'No events' }];

      list.forEach((item, i) => {
        const row = layout.cols[c].rows[i];
        const y = row?.y ?? 250;
        const h = row?.height ?? 94;
        deck += rect(col.x + 10, y + 3, 144, h - 8, c === 0 ? C.white : C.ink);
        deck += fitted(item.title, col.x + 18, y + 8, 128, h - 18, [15, 13.5, 12], { f: 'ui', fill: c === 0 ? C.ink : C.white, middle: true });
      });
      out += slide(k, c === 0 ? -180 : 180, 0, deck);
    });
    return field(C.ink) + fade(1 - exit, out);
  }
};
