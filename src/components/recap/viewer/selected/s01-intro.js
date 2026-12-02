const drawHeatmap = (b, m, L, cardTop, cardH) => {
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
  const gridH = 7 * (cell + gap) - gap;
  const x0 = (W - gridW) / 2;
  const y0 = cardTop + 30;
  const reveal = arrive(b, 0.2, 2.2);
  let out = rect(12, cardTop, W - 24, cardH, C.ink);
  out += txt(L === 'ja' ? '12か月の現場ヒートマップ' : '12-MONTH ACTIVITY', 22, cardTop + 18, 12, { f: 'ui', fill: C.cyan });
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
    out += txt(L === 'ja' ? `${mIdx + 1}月` : MONTHS[mIdx].slice(0, 3), mx, y0 + gridH + 14, 12, { f: 'ui', fill: C.page });
  }
  out += txt(L === 'ja' ? '1マス＝1日 · 1件 / 2件以上 / 最多' : '1 cell = 1 day · 1 event / 2+ / peak', 22, cardTop + cardH - 10, 12, { f: 'ui', fill: C.page, max: 316 });
  return out;
};

SCENES.intro = {
  say: (L) => {
    const ja = L === 'ja';
    const base = ja ? `${FACTS.year}年、イベノ登録${FACTS.events}件、参加日数${FACTS.dates}日` : `${FACTS.year}: ${FACTS.events} events logged across ${FACTS.dates} days`;
    const fav = FACTS.favoritesOnly ? (ja ? '（お気に入りのみ）' : ' (favorites only)') : '';
    const cmp = FACTS.compare
      ? (ja ? `。${FACTS.compare.prevYear}年比 ${FACTS.compare.deltaEvents >= 0 ? '+' : ''}${FACTS.compare.deltaEvents}件` : `. ${FACTS.compare.deltaEvents >= 0 ? '+' : ''}${FACTS.compare.deltaEvents} vs ${FACTS.compare.prevYear}`)
      : '';
    return `${base}${fav}${cmp}`;
  },
  draw: (b, L, { m, exit, height = H }) => {
    const ja = L === 'ja';
    const extra = Math.max(0, height - H);
    const hasCompare = Boolean(FACTS.compare);
    const compareH = hasCompare ? 60 : 0;
    const compareTop = hasCompare ? height - compareH - 18 : height - 18;
    const heatH = 112;
    const heatTop = compareTop - heatH - (hasCompare ? 10 : 0);
    const heroShift = Math.max(0, heatTop - 378);
    const heroSize = Math.min(240, 324 / measure(String(FACTS.events), 1, 'num'));
    const heroY = (116 + heatTop - 100 + heroSize * .72) / 2;
    const yearY = 96;
    let out = field(C.blue, height);
    out += fade(arrive(b, 0, 0.8), txt(FACTS.year, 18, Math.max(96, yearY), 50, { f: 'num', fill: C.white }));
    if (FACTS.favoritesOnly) {
      out += fade(arrive(b, 0.3, 0.6), rect(166, 68 + Math.round(heroShift * 0.35), 176, 30, C.ink) + txt(ja ? 'お気に入りのみ' : 'FAVORITES ONLY', 254, 88 + Math.round(heroShift * 0.35), 15, { f: 'ui', fill: C.cyan, anchor: 'middle' }));
    }
    const hero = flat(String(FACTS.events), 180, heroY, heroSize);
    out += b < m.land ? hero : stamp(b, m.land, 180, heroY - 64, hero);
    out += fade(arrive(b, m.land + 0.4, 0.6), flat(ja ? '件のイベント' : 'events', 180, heroY + 50, ja ? 30 : 32, { max: 324 }));
    out += fade(arrive(b, m.land + 0.8, 0.6), flat(ja ? `参加日数 ${FACTS.dates}日` : `across ${FACTS.dates} days`, 180, heroY + 82, ja ? 21 : 24, { fill: C.page, max: 324 }));
    out += drawHeatmap(b, m, L, heatTop, heatH);
    if (FACTS.compare) {
      const { prevYear, prevEvents, deltaEvents, cutoff } = FACTS.compare;
      const sign = deltaEvents > 0 ? '+' : '';
      const cut = cutoff ? (ja ? `（${dayText(cutoff, 'ja')}時点）` : ` through ${dayText(cutoff, 'en')}`) : '';
      const line = ja ? `${prevYear}年比 ${sign}${deltaEvents}件（前年 ${prevEvents}件）` : `${sign}${deltaEvents} vs ${prevYear} (${prevEvents} logged)`;
      out += slide(arrive(b, m.settled - 0.6, 0.6), 0, 48, rect(12, compareTop, W - 24, compareH, C.ink) + txt(ja ? `前年同期比${cut}` : `VS ${prevYear}${cut}`, 22, compareTop + 22, 12, { f: 'ui', fill: C.cyan, max: 316 }) + txt(line, 22, compareTop + compareH - 14, 16, { f: 'ui', fill: C.white, max: 316 }));
    }
    return field(C.ink, height) + fade(1 - exit, out);
  }
};
