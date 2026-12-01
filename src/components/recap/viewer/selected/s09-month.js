SCENES.month = {
  say: (L) => `${L === 'ja' ? 'いちばん忙しかった月' : 'Your busiest month'}: ${monthName(FACTS.month.month, L)}, ${FACTS.month.count} ${L === 'ja' ? '件のイベント' : 'events'}. ${FACTS.month.strips.map((s) => s.title).join('. ')}${spokenMore(FACTS.month.more, 'events', L)}${FACTS.month.thread ? `. ${FACTS.month.thread.name}: ${FACTS.month.thread.count}` : ''}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { month, count: total, strips, thread } = FACTS.month;
    const months = FACTS.heatmap.months;
    const maxM = Math.max(1, ...months);
    const open = arrive(b, 0, 0.5);
    let out = field(C.ink);
    out += rect(0, 48, W, 132, C.blue);
    out += rect(12, 54, 226, 24, C.ink) + txt(ja ? 'いちばん忙しかった月' : 'YOUR BUSIEST MONTH', 18, 72, 13, { f: 'ui', fill: C.cyan, max: 214 });
    const scan = b < m.land ? Math.min(12, 1 + Math.floor(seg(b, m.items[0], m.items[1]) * 11)) : month;
    out += flat(monthName(scan, L), 18, 138, ja ? 64 : 80, { anchor: 'start', max: 156 });
    if (b >= m.land) out += stamp(b, m.land, 266, 114, flat(String(total), 266, 144, 108, { fill: C.white, max: 150 }) + flat(ja ? '件のイベント' : 'events', 266, 168, 18, { max: 150 }));
    out += rect(12, 190, W - 24, 96, C.text);
    months.forEach((n, i) => {
      const x = 20 + i * 27;
      const isPeak = i + 1 === scan;
      const barH = (n / maxM) * 58 * arrive(b, spread(m.items, 12, i), 0.35);
      out += rect(x, 262 - barH, 20, barH, isPeak ? C.cyan : C.white, isPeak ? '' : 'opacity="0.35"');
      out += txt(String(i + 1), x + 10, 278, 12, { f: 'num', fill: isPeak ? C.cyan : C.page, anchor: 'middle' });
    });
    const shown = strips.slice(0, thread ? 4 : 5);
    const listTop = 296;
    const listBottom = thread ? 508 : 576;
    const height = (listBottom - listTop) / shown.length;
    shown.forEach((strip, i) => {
      const y = listTop + i * height;
      const light = i % 2 === 0;
      const ink = light ? C.ink : C.white;
      const row = rect(12, y + 2, W - 24, height - 4, light ? C.page : C.text)
        + txt(dayText(strip.date, L), 22, y + height / 2 + 5, 13, { f: ja ? 'ui' : 'num', fill: light ? C.blue : C.cyan, max: 72 })
        + fitted(strip.title, 96, y + 4, 240, height - 8, [16, 14, 12.5], { f: 'ui', fill: ink, middle: true });
      out += slide(arrive(b, spread([m.land + 0.2, m.land + 1], shown.length, i), 0.4), (i % 2 ? 1 : -1) * 320, 0, row);
    });
    if (thread) out += slide(arrive(b, m.settled - 0.9), 0, 120, rect(0, 514, W, 126, C.blue) + txt(thread.name, 18, 546, 26, { max: 324 }) + txt(ja ? `${month}月は${thread.count}件に出演` : `Listed in ${thread.count} of them`, 18, 574, 15, { f: 'ui', fill: C.page, max: 324 }));
    return field(C.ink) + squash(open * (1 - exit), 1, out);
  }
};
