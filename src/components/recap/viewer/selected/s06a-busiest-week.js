SCENES.busiestWeek = {
  say: (L) => {
    const w = FACTS.busiestWeek;
    const ja = L === 'ja';
    return `${ja ? 'いちばん濃かった7日間' : 'Busiest 7-day run'}: ${spanText(w.dates, L)}, ${w.count} ${ja ? '件のイベント' : 'events'}. ${w.strips.map((s) => `${dayText(s.date, L)} ${s.title}`).join('. ')}${spokenMore(w.more, 'events', L)}`;
  },
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const w = FACTS.busiestWeek;
    const startIso = w.dates[0];
    const counts = Array.from({ length: 7 }, (_, i) => {
      const iso = addDays(startIso, i);
      return FACTS.heatmap.days[iso] ?? 0;
    });
    const peak = Math.max(1, ...counts);
    let out = field(C.ink);
    out += fade(arrive(b, 0, 0.5), txt(ja ? `いちばん濃かった7日間${FACTS.busiestWeek.tieCount > 1 ? ` · 同率${FACTS.busiestWeek.tieCount}` : ''}` : `YOUR BUSIEST 7 DAYS${FACTS.busiestWeek.tieCount > 1 ? ` · ${FACTS.busiestWeek.tieCount} TIED` : ''}`, 18, 82, 13.5, { f: 'ui', fill: C.cyan, max: 324 }));
    out += fade(arrive(b, 0.4, 0.5), txt(spanText(w.dates, L), 18, 126, 30, { f: ja ? 'jp' : 'num', fill: C.white, max: 216 }));
    const lit = b < m.items[0] ? 0 : Math.min(7, 1 + Math.floor(seg(b, m.items[0], m.items[1]) * 6));
    const runningCount = b >= m.land ? w.count : counts.slice(0, lit).reduce((sum, n) => sum + n, 0);
    out += fade(arrive(b, m.items[0], 0.3), flat(String(runningCount), 312, 132, 68, { anchor: 'end', fill: C.white, max: 88 }) + txt(ja ? '件' : 'x', 316, 130, 20, { f: ja ? 'jp' : 'num', fill: C.cyan }));
    out += rect(12, 148, W - 24, 124, C.text);
    counts.forEach((n, i) => {
      const iso = addDays(startIso, i);
      const x = 22 + i * 46;
      const barH = (n / peak) * 68 * arrive(b, spread(m.items, 7, i), 0.35);
      out += rect(x, 232 - barH, 34, barH, n === peak ? C.cyan : C.blue);
      if (n > 0) out += txt(String(n), x + 17, 226 - barH, 13, { f: 'num', fill: C.white, anchor: 'middle' });
      out += txt(String(Number(iso.slice(8))), x + 17, 254, 13, { f: 'num', fill: C.page, anchor: 'middle' });
    });
    const shown = w.strips;

    shown.forEach((strip, i) => {
      const { y, height, lines, fontSize } = layout.rows[i];
      const k = arrive(b, spread(m.items, shown.length, i), 0.45);
      const row = rect(12, y + 3, W - 24, height - 6, i % 2 === 0 ? C.page : C.ink, i % 2 ? `stroke="${C.muted}" stroke-width="1"` : '')
        + txt(dayText(strip.date, L), 22, y + height / 2 + 5, 13, { f: ja ? 'ui' : 'num', fill: i % 2 === 0 ? C.blue : C.cyan, max: 68 })
        + block(lines, 94, y + (height - lines.length * fontSize * 1.4) / 2 + fontSize, fontSize, fontSize * 1.4, { f: 'ui', fill: i % 2 === 0 ? C.ink : C.white });
      out += fade(k, slide(k, 0, 24, row));
    });
    return field(C.ink) + fade(1 - exit, out);
  }
};
