SCENES.day = {
  say: (L) => {
    const p = FACTS.peak;
    const ja = L === 'ja';
    const base = `${ja ? 'いちばんイベントを詰め込んだ日' : 'Your busiest day'}: ${dayText(p.date, L)}, ${p.count} ${ja ? '件のイベント' : 'events'}. ${p.place ? `${p.place}. ` : ''}${p.title || p.labels.join(', ')}`;
    return base + spokenMore(p.more, 'events', L);
  },
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const p = FACTS.peak;
    const shutter = arrive(b, 0, 0.7);
    let out = field(C.ink);
    out += rect(0, 48, W, 108 * shutter, C.blue);
    out += slide(arrive(b, 0.3, 0.5), -180, 0, txt(dayText(p.date, L), 18, 102, 44, { f: ja ? 'jp' : 'num', fill: C.white, max: 204 }));
    out += stamp(b, m.land, 294, 96, flat(String(p.count), 312, 118, 76, { anchor: 'end', fill: C.white, max: 96 }) + txt(ja ? '件' : 'x', 316, 116, 20, { f: ja ? 'jp' : 'num', fill: C.cyan }));
    const headline = p.place
      ? (ja ? `いちばん濃かった1日 · 1会場で${p.count}イベント` : `Busiest day · ${p.count} events at one venue`)
      : (ja ? `いちばん濃かった1日 · ${p.count}イベント` : `Busiest day · ${p.count} events in one day`);
    out += fade(arrive(b, 0.7, 0.5), txt(headline, 18, 140, 15.5, { f: 'ui', fill: C.page, max: 324 }));
    const sub = [p.title, p.place, p.performer].filter(Boolean).slice(0, 2).join(' · ');
    if (sub) out += slide(arrive(b, 1.0, 0.5), 0, -24, rect(0, 156, W, 44, C.text) + fitted(sub, 18, 160, 324, 36, [16, 14, 12], { f: 'ui', fill: C.cyan, middle: true }));
    const top = sub ? 210 : 168;
    const avail = 576 - top;
    const items = p.labels;
    const height = layout.rows[0].height;
    const spineH = Math.max(0, layout.rows.at(-1).y + layout.rows.at(-1).height / 2 - top - height / 2) * arrive(b, m.items[0], 2.4);
    out += rect(27, top + height / 2, 2, spineH, C.cyan);
    items.forEach((label, i) => {
      const { y, height } = layout.rows[i];
      const at = spread(m.items, items.length, i);
      const k = arrive(b, at, 0.4);
      const cy = y + height / 2;
      const card = circle(28, cy, 7, i % 2 === 0 ? C.cyan : C.white)
        + rect(46, y + 4, W - 62, height - 8, i % 2 === 0 ? C.text : C.ink, `stroke="${i % 2 === 0 ? C.cyan : C.muted}" stroke-width="1"`)
        + fitted(label, 56, y + 8, W - 82, height - 16, [20, 18, 16, 14, 13, 12], { f: 'ui', fill: C.white, middle: true });
      out += fade(k, slide(k, 28, 0, card));
    });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
