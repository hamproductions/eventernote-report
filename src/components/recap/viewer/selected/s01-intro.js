const drawHeatmap = (b, m, L) => {
  const { days, maxDay } = FACTS.heatmap;
  const year = Number(FACTS.year);
  const start = new Date(Date.UTC(year, 0, 1));
  const offset = start.getUTCDay();
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalDays = isLeap ? 366 : 365;
  const cols = Math.ceil((offset + totalDays) / 7);
  const cell = 4.8;
  const gap = 1;
  const gridW = cols * (cell + gap) - gap;
  const x0 = (W - gridW) / 2;
  const y0 = 398;
  const reveal = arrive(b, 0.2, 2.2);
  let out = rect(12, 374, W - 24, 112, C.ink);
  out += txt(L === 'ja' ? '12か月の現場ヒートマップ' : '12-MONTH ACTIVITY', 22, 390, 12, { f: 'ui', fill: C.cyan });
  for (let d = 0; d < totalDays; d++) {
    const col = Math.floor((offset + d) / 7);
    if (col / cols > reveal) continue;
    const row = (offset + d) % 7;
    const iso = new Date(Date.UTC(year, 0, 1 + d)).toISOString().slice(0, 10);
    const count = days[iso] ?? 0;
    const fill = !count ? '#2B2B2B' : count >= maxDay && maxDay > 1 ? C.white : count >= 2 ? C.cyan : C.blue;
    out += rect(x0 + col * (cell + gap), y0 + row * (cell + gap), cell, cell, fill);
  }
  for (const mIdx of [0, 3, 6, 9]) {
    const mx = x0 + (mIdx / 12) * gridW + 2;
    out += txt(L === 'ja' ? `${mIdx + 1}月` : MONTHS[mIdx].slice(0, 3), mx, y0 + 54, 12, { f: 'ui', fill: C.page });
  }
  out += txt(L === 'ja' ? '1マス＝1日 · 青1件 / 水色2件+ / 白最多' : '1 square = 1 day · blue 1 / cyan 2+ / white peak', 22, 476, 12, { f: 'ui', fill: C.page, max: 316 });
  return out;
};

SCENES.intro = {
  say: (L) => {
    const ja = L === 'ja';
    const base = ja ? `${FACTS.year}年、イベノ登録${FACTS.events}件、登録日は${FACTS.dates}日` : `${FACTS.year}: ${FACTS.events} events logged on ${FACTS.dates} dates`;
    const fav = FACTS.favoritesOnly ? (ja ? '（お気に入りのみ）' : ' (favorites only)') : '';
    const cmp = FACTS.compare
      ? (ja ? `。${FACTS.compare.prevYear}年比 ${FACTS.compare.deltaEvents >= 0 ? '+' : ''}${FACTS.compare.deltaEvents}件` : `. ${FACTS.compare.deltaEvents >= 0 ? '+' : ''}${FACTS.compare.deltaEvents} vs ${FACTS.compare.prevYear}`)
      : '';
    return `${base}${fav}${cmp}`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    let out = field(C.blue);
    out += fade(arrive(b, 0, 0.8), txt(FACTS.year, 18, 102, 50, { f: 'num', fill: C.white }));
    if (FACTS.favoritesOnly) {
      out += fade(arrive(b, 0.3, 0.6), rect(166, 68, 176, 30, C.ink) + txt(ja ? 'お気に入りのみ' : 'FAVORITES ONLY', 254, 88, 15, { f: 'ui', fill: C.cyan, anchor: 'middle' }));
    }
    const hero = flat(String(FACTS.events), 180, 278, 200, { max: 336 });
    out += b < m.land ? hero : stamp(b, m.land, 180, 214, hero);
    out += fade(arrive(b, m.land + 0.4, 0.6), flat(ja ? '件のイベント' : 'events on the books', 180, 328, ja ? 30 : 32, { max: 324 }));
    out += fade(arrive(b, m.land + 0.8, 0.6), flat(ja ? `${FACTS.dates}日、現場へ` : `${FACTS.dates} days out`, 180, 360, ja ? 21 : 24, { fill: C.page, max: 324 }));
    out += drawHeatmap(b, m, L);
    if (FACTS.compare) {
      const { prevYear, prevEvents, deltaEvents, cutoff } = FACTS.compare;
      const sign = deltaEvents > 0 ? '+' : '';
      const cut = cutoff ? (ja ? `（${dayText(cutoff, 'ja')}時点）` : ` through ${dayText(cutoff, 'en')}`) : '';
      const line = ja ? `${prevYear}年比 ${sign}${deltaEvents}件（前年 ${prevEvents}件）` : `${sign}${deltaEvents} vs ${prevYear} (${prevEvents} logged)`;
      out += slide(arrive(b, m.settled - 0.6, 0.6), 0, 48, rect(12, 494, W - 24, 54, C.ink) + txt(ja ? `前年同期比${cut}` : `VS ${prevYear}${cut}`, 22, 514, 12, { f: 'ui', fill: C.cyan, max: 316 }) + txt(line, 22, 537, 16, { f: 'ui', fill: C.white, max: 316 }));
    }
    return field(C.ink) + fade(1 - exit, out);
  }
};
