SCENES.streak = {
  say: (L) => {
    const s = FACTS.streak;
    const ja = L === 'ja';
    return `${ja ? `最長${s.days}日連続` : `${s.days}-day streak`}: ${spanText([s.start, s.end], L)}. ${s.strips.map((x) => `${dayText(x.date, L)} ${x.title}`).join('. ')}${spokenMore(s.more, 'dates', L)}`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const s = FACTS.streak;
    let out = field(C.ink);
    out += fade(arrive(b, 0, 0.5), txt(ja ? '最長連続参戦' : 'LONGEST STREAK', 18, 84, 14, { f: 'ui', fill: C.cyan }));
    const runningDays = b >= m.land ? s.days : b < m.items[0] ? 0 : Math.min(s.days, 1 + Math.floor(seg(b, m.items[0], m.items[1]) * (s.days - 1)));
    out += fade(arrive(b, m.items[0], 0.3), flat(ja ? `${runningDays}日連続` : `${runningDays} DAYS`, 18, 170, ja ? 72 : 84, { anchor: 'start', fill: C.white, max: 324 }));
    out += fade(arrive(b, m.land + 0.3, 0.5), rect(0, 190, W, 36, C.blue) + txt(spanText([s.start, s.end], L), 18, 214, 19, { f: ja ? 'jp' : 'num', fill: C.white, max: 324 }));
    const nodes = Math.min(s.days, 12);
    const trackW = 312 * seg(b, m.items[0], m.items[1]);
    out += rect(24, 250, trackW, 4, C.cyan);
    for (let i = 0; i < nodes; i++) {
      const cx = nodes === 1 ? 180 : 24 + (i / (nodes - 1)) * 312;
      const k = arrive(b, spread(m.items, nodes, i), 0.3);
      if (k > 0) out += circle(cx, 252, 6 * k, i === 0 || i === nodes - 1 ? C.white : C.cyan);
    }
    const height = 296 / s.strips.length;
    s.strips.forEach((strip, i) => {
      const y = 278 + i * height;
      const k = arrive(b, spread(m.items, s.strips.length, i), 0.45);
      const row = rect(14, y + 3, W - 28, height - 6, i % 2 === 0 ? C.text : C.page)
        + txt(dayText(strip.date, L), 24, y + height / 2 + 5, 13, { f: ja ? 'ui' : 'num', fill: i % 2 === 0 ? C.cyan : C.blue, max: 68 })
        + fitted(strip.title, 96, y + 6, 238, height - 12, [16, 14, 12.5], { f: 'ui', fill: i % 2 === 0 ? C.white : C.ink, middle: true });
      out += fade(k, slide(k, (i % 2 ? 1 : -1) * 40, 0, row));
    });
    return field(C.ink) + fade(1 - exit, out);
  }
};
