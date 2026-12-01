SCENES.venue = {
  say: (L) => `${FACTS.venue.name}: ${FACTS.venue.count} ${L === 'ja' ? '日' : 'dates'}. ${FACTS.venue.chapters.map((c) => `${spanText(c.dates, L)}, ${c.title}`).join('. ')}${spokenMore(FACTS.venue.more, 'dates', L)}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { venue } = FACTS;
    const chars = [...venue.name].length <= 10 ? [...venue.name] : [];
    const step = Math.min(80, 520 / Math.max(1, chars.length));
    const gap = (venue.more ? 354 : 360) / venue.chapters.length;
    const wide = chars.length ? 270 : 370;
    let out = field(C.blue);
    chars.forEach((ch, i) => {
      out += stamp(b, (i / chars.length) * 1.6 - 0.01, 310, 64 + (i + 0.5) * (524 / chars.length), txt(ch, 310, 64 + (i + 0.5) * (524 / chars.length) + step * 0.38, step, { fill: C.white, anchor: 'middle' }));
    });
    out += rect(0, 56, 254, 22, C.ink) + txt(ja ? 'ホーム現場' : 'YOUR MAIN GENBA', 18, 72, 13, { f: 'ui', fill: C.cyan, max: 228 });
    out += txt(ja ? `${venue.count}日通った` : `${venue.count} days`, 18, 114, 38, { f: ja ? 'jp' : 'num', fill: C.white, max: 236 });
    out += rect(0, 124, 254, 72, C.ink);
    out += fitted(venue.name, 18, 128, 228, 64, [26, 22, 18, 15, 12], { fill: C.white, middle: true });
    venue.chapters.forEach((chapter, i) => {
      const y = 204 + i * (gap + 8);
      const dark = i % 2 === 1;
      let bar = rect(-10, y, wide, gap, dark ? C.ink : C.cyan);
      bar += txt(spanText(chapter.dates, L), 18, y + 31, ja ? 25 : 30, { f: ja ? 'jp' : 'num', fill: dark ? C.white : C.ink, max: 232 });
      bar += fitted(chapter.title, 18, y + 39, 232, gap - 42, [20, 17, 14, 12], { fill: dark ? C.white : C.ink });
      out += group(`translate(0 ${n2(lerp(0, 300 - y, exit))})`, slide(arrive(b, spread([m.items[0], m.land], venue.chapters.length, i)), -290, 0, bar));
    });
    if (venue.more) out += rect(0, 590, 254, 24, C.ink) + txt(moreText(venue.more, 'dates', L), 18, 607, 14, { fill: C.white });
    return field(C.ink) + squash(1, 1 - exit, out);
  }
};
