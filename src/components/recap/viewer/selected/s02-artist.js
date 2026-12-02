const beamX = (date) => 20 + (dayOfYear(date) / 364) * 184;

SCENES.artist = {
  say: (L) => {
    const a = FACTS.artist;
    return L === 'ja' ? `${a.sole ? 'いちばん多い名前は' : ''}${a.name}、出演イベント登録${a.events}件、${a.dates.length}日` : `${a.sole ? 'Most listed performer: ' : ''}${a.name}, ${a.events} events on ${a.dates.length} dates`;
  },
  draw: (b, L, { m, exit, height }) => {
    const ja = L === 'ja';
    const { artist, runner } = FACTS;
    const yAt = y => 48 + (y - 48) * (height - 48) / 592;
    const chars = [...artist.name];
    const settle = easeInOut(seg(b, m.items[1] + 0.45, m.items[1] + 1.2));
    const rows = Math.ceil(chars.length / 2);
    const big = Math.min(170, 500 / rows);
    const small = Math.min(128, (height - 140) / chars.length);
    const spot = (i) => [chars.length % 2 && i === chars.length - 1 ? 180 : i % 2 ? 266 : 94, 80 + (Math.floor(i / 2) + 0.5) * (505 / rows)];
    let out = field(C.blue);
    chars.forEach((ch, i) => {
      const at = i ? spread(m.items, chars.length, i) : -1;
      if (b < at) return;
      const size = lerp(big, small, settle);
      const x = lerp(spot(i)[0], 290, settle);
      const y = lerp(spot(i)[1], 60 + (i + 0.5) * ((height - 112) / chars.length), settle);
      out += stamp(b, at, x, y, txt(ch, x, y + size * 0.38, size, { fill: C.white, anchor: 'middle' }));
    });
    if (settle <= 0) return out;
    (ja ? [`${FACTS.year}年、`, artist.sole ? 'いちばん会った人' : '何度も会った人'] : artist.sole ? ['Your most-seen artist', `of ${FACTS.year}`] : ['A familiar name', 'on repeat']).forEach((line, i) => {
      out += txt(line, 18, 90 + i * 25, 20, { fill: C.white, max: 200, opacity: seg(b, 2.9 + i * 0.15, 3.2 + i * 0.15) });
    });
    out += count(b, artist.events, 114, yAt(314), 192, { from: m.stops[0], land: m.land, fill: C.white, max: 200 });
    out += stamp(b, m.land, 114, yAt(368), flat(ja ? '件のイベント' : 'events', 114, yAt(368), ja ? 24 : 34, { max: 196 }));
    if (b >= m.land + 0.5) {
      const compact = clamp((height - 560) / 160);
      const dateSize = lerp(52, 78, compact);
      const dateY = height - 184 - 14 * compact;
      out += stamp(b, m.land + 0.5, 110, dateY, txt(String(artist.dates.length), 18, dateY, dateSize, { f: 'num', fill: C.white }) + txt(ja ? '日' : 'dates', 28 + measure(String(artist.dates.length), dateSize, 'num'), dateY - 2, 20, { fill: C.white, max: 108 }));
      out += rect(18, height - 132, 190, 2, C.white);
      const peak = Math.max(1, ...artist.months);
      artist.months.forEach((total, i) => {
        const h = total / peak * 40 * arrive(b, m.land + 0.8 + i * 0.1, 0.4);
        const label = `${monthName(i + 1, L)} · ${total}${ja ? '件のイベント' : ` ${plural(total, 'event', 'events')}`}`;
        out += `<g tabindex="0" role="button" data-chart-label="${escapeXml(label)}" aria-label="${escapeXml(label)}"><title>${escapeXml(label)}</title>${rect(18 + i * 15.8, height - 132 - h, 12, h, total === peak ? C.ink : C.white)}${rect(16 + i * 15.8, height - 176, 15.8, 46, 'transparent')}</g>`;
      });
      out += rect(0, height - 130, 226, 18, C.ink);
      [0, 3, 6, 9].forEach((month) => {
        out += txt(monthName(month + 1, L), 18 + month * 15.8, height - 116, 12, { f: 'ui' });
      });
    }
    const runners = FACTS.artistRanking.slice(1, 4);
    runners.forEach((person, i) => {
      const r = arrive(b, m.settled - .8 + i * .15, .4);
      const rank = FACTS.artistRanking.findIndex(item => item.events === person.events) + 1;
      const y = height - 104 + i * 30;
      const detail = ja ? `${person.events}件 · ${person.dates.length}日` : `${person.events} events · ${person.dates.length} dates`;
      out += slide(r, -300, 0, rect(0, y, 226, 30, C.ink) + txt(String(rank), 12, y + 18, 14, { fill: C.cyan, f: 'num' }) + txt(person.name, 30, y + 13, 12, { f: 'ui', max: 184 }) + txt(detail, 30, y + 27, 12, { f: 'ui', fill: C.cyan, max: 184 }));
    });
    if (runners.length) {
      const tied = FACTS.artistRanking.slice(4).filter(person => person.events === runners.at(-1).events).length;
      out += rect(0, height - 14, 226, 14, C.ink);
      if (tied) out += txt(ja ? `同率ほか${tied}人` : `+${tied} tied`, 214, height - 4, 12, { f: 'ui', anchor: 'end' });
    }
    const from = FACTS.peak && artist.dates.includes(FACTS.peak.date) ? beamX(FACTS.peak.date) - 3 : 180;
    if (exit > 0) out += rect(lerp(from, 0, exit), lerp(494, 48, exit), lerp(7, W, exit), lerp(62, H, exit), C.cyan);
    return out;
  }
};
