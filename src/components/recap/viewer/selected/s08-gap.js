SCENES.gap = {
  say: (L) => `${FACTS.roam.name}: ${FACTS.roam.venues} ${L === 'ja' ? '会場で開催された出演イベント' : 'venues across their events on your log'}. ${FACTS.roam.names.join(', ')}${spokenMore(FACTS.roam.more, 'listings', L)}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { name, venues, names, more } = FACTS.roam;
    const seam = arrive(b, m.items[0], 0.7) * (1 - exit);
    const open = easeInOut(seg(b, 1, m.items[1])) * (1 - exit);
    const lift = (1 - open) * 170;
    const height = (more ? 314 : 340) / names.length;
    let middle = rect(0, 150, W, 340, C.white);
    names.forEach((venue, i) => {
      const y = 150 + i * height;
      middle += slide(arrive(b, spread([m.items[1] - 0.6, m.land], names.length, i)), i % 2 ? 380 : -380, 0, rect(0, y, W, height - 2, i % 2 ? C.white : C.page) + fitted(venue, 18, y + 8, 324, height - 14, [28, 24, 20, 17, 14, 12], { fill: C.ink, middle: true }));
    });
    if (more) middle += rect(0, 464, W, 26, C.ink) + txt(moreText(more, 'listings', L), 18, 482, 14, { f: 'ui', fill: C.cyan, max: 324 });
    const top = rect(0, -170, W, 320, C.text) + txt(ja ? 'この人を追って巡った会場' : 'FOLLOWED ACROSS VENUES', 18, 66, 13, { f: 'ui', fill: C.cyan, max: 324 }) + fitted(name, 18, 74, 324, 68, [52, 44, 36, 30, 24, 20], {});
    let low = rect(0, 490, W, 320, C.blue);
    if (b >= m.land) low += stamp(b, m.land, 180, 538, txt(String(venues), 18, 572, 86, { f: 'num', fill: C.white }) + txt(ja ? '会場を巡った' : 'different venues', 36 + measure(String(venues), 86, 'num'), 560, 28, { f: ja ? 'jp' : 'num', max: 220 }));
    const half = 170 * open;
    return field(C.ink) + `<clipPath id="seam"><rect x="0" y="${n2(320 - half)}" width="360" height="${n2(half * 2)}"/></clipPath><g clip-path="url(#seam)">${middle}</g><clipPath id="open"><rect x="0" y="${n2(320 - 330 * seam)}" width="360" height="${n2(660 * seam)}"/></clipPath><g clip-path="url(#open)">${group(`translate(0 ${n2(lift)})`, top)}${group(`translate(0 ${n2(-lift)})`, low)}</g>`;
  }
};
