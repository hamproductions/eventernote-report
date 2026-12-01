SCENES.artist = {
  say: L => `${L === 'ja' ? 'いちばん会った人' : 'Your most-seen artist'}: ${FACTS.artist.name}, ${FACTS.artist.events} ${L === 'ja' ? 'イベント' : 'events'}, ${FACTS.artist.dates.length} ${L === 'ja' ? '日' : 'days'}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const a = FACTS.artist;
    const peak = Math.max(1, ...a.months);
    let out = field(C.blue);
    out += txt(ja ? 'いちばん会った人' : 'YOUR MOST-SEEN ARTIST', 18, 78, 14, { f: 'ui', max: 324 });
    out += slide(arrive(b, 0, .7), 0, 28, fitted(a.name, 18, 90, 324, 92, [56, 46, 38, 30, 24], { middle: true }));
    out += count(b, a.events, 106, 280, 130, { from: .4, land: m.land, max: 176 });
    out += txt(ja ? 'イベント' : 'events', 218, 238, 23, { max: 124 });
    out += txt(ja ? `${a.dates.length}日会った` : `on ${a.dates.length} dates`, 218, 274, 19, { f: 'ui', max: 124 });
    out += rect(12, 302, 336, 126, C.ink);
    out += txt(ja ? '月ごとのイベント数' : 'EVENTS BY MONTH', 22, 322, 12, { f: 'ui', fill: C.cyan });
    a.months.forEach((n, i) => {
      const x = 22 + i * 26.5;
      const h = n / peak * 60 * arrive(b, .5 + i * .1, .45);
      out += rect(x, 400 - h, 18, h, n === peak ? C.cyan : C.white);
      if (n) out += txt(String(n), x + 9, 395 - h, 11, { f: 'num', anchor: 'middle' });
      out += txt(String(i + 1), x + 9, 419, 11, { f: 'num', anchor: 'middle' });
    });
    return field(C.ink) + fade(1 - exit, out);
  }
};
