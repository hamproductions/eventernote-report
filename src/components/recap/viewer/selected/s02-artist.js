const beamX = (date) => 20 + (dayOfYear(date) / 364) * 184;

SCENES.artist = {
  say: (L) => {
    const a = FACTS.artist;
    return L === 'ja' ? `${a.sole ? 'いちばん多い名前は' : ''}${a.name}、出演イベント登録${a.events}件、${a.dates.length}日` : `${a.sole ? 'Most listed performer: ' : ''}${a.name}, ${a.events} events on ${a.dates.length} dates`;
  },
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { artist, runner } = FACTS;
    const chars = [...artist.name];
    const settle = easeInOut(seg(b, m.items[1] + 0.45, m.items[1] + 1.2));
    const rows = Math.ceil(chars.length / 2);
    const big = Math.min(170, 500 / rows);
    const small = Math.min(128, 500 / chars.length);
    const spot = (i) => [chars.length % 2 && i === chars.length - 1 ? 180 : i % 2 ? 266 : 94, 80 + (Math.floor(i / 2) + 0.5) * (505 / rows)];
    let out = field(C.blue);
    chars.forEach((ch, i) => {
      const at = i ? spread(m.items, chars.length, i) : -1;
      if (b < at) return;
      const size = lerp(big, small, settle);
      const x = lerp(spot(i)[0], 290, settle);
      const y = lerp(spot(i)[1], 60 + (i + 0.5) * (528 / chars.length), settle);
      out += stamp(b, at, x, y, txt(ch, x, y + size * 0.38, size, { fill: C.white, anchor: 'middle' }));
    });
    if (settle <= 0) return out;
    (ja ? [`${FACTS.year}年、`, artist.sole ? 'いちばん会った人' : '何度も会った人'] : artist.sole ? ['Your most-seen artist', `of ${FACTS.year}`] : ['A familiar name', 'on repeat']).forEach((line, i) => {
      out += txt(line, 18, 90 + i * 25, 20, { fill: C.white, max: 200, opacity: seg(b, 2.9 + i * 0.15, 3.2 + i * 0.15) });
    });
    out += count(b, artist.events, 114, 330, 176, { from: m.stops[0], land: m.land, fill: C.white, max: 200 });
    out += stamp(b, m.land, 114, 396, flat(ja ? '件のイベント' : 'events', 114, 402, ja ? 24 : 34, { max: 196 }));
    if (b >= m.land + 0.5) {
      out += stamp(b, m.land + 0.5, 110, 450, txt(String(artist.dates.length), 18, 480, 78, { f: 'num', fill: C.white }) + txt(ja ? '日' : 'dates', 28 + measure(String(artist.dates.length), 78, 'num'), 478, 20, { fill: C.white, max: 108 }));
      out += rect(18, 556, 190, 2, C.white);
      artist.dates.forEach((date, i) => {
        const picked = date === FACTS.peak?.date;
        const h = (picked ? 62 : 42) * arrive(b, m.land + 0.8 + (i / artist.dates.length) * 1.4, 0.4);
        out += rect(beamX(date) - (picked ? 3 : 1.5), 556 - h, picked ? 7 : 3.5, h, picked ? C.ink : C.white);
      });
      out += rect(0, 558, 226, 18, C.ink);
      [0, 3, 6, 9].forEach((month) => {
        out += txt(monthName(month + 1, L), 18 + month * 15.8, 572, 12, { f: 'ui' });
      });
    }
    const r = arrive(b, m.settled - 0.8, 0.5);
    if (r > 0 && runner) {
      const line = ja ? `${runner.name} ${runner.events}件・${runner.dates.length}日` : `${runner.name}: ${runner.events} events, ${runner.dates.length} dates`;
      out += slide(r, -300, 0, rect(0, 576, 226, 64, C.ink) + txt(line, 12, 592, 12, { f: 'ui', max: 210 }));
    }
    const from = FACTS.peak && artist.dates.includes(FACTS.peak.date) ? beamX(FACTS.peak.date) - 3 : 180;
    if (exit > 0) out += rect(lerp(from, 0, exit), lerp(494, 48, exit), lerp(7, W, exit), lerp(62, H, exit), C.cyan);
    return out;
  }
};
