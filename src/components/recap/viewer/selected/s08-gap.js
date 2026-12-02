SCENES.gap = {
  say: L => `${FACTS.roam.name}: ${FACTS.roam.venues} ${L === 'ja' ? '会場' : 'venues'}. ${FACTS.roam.names.map((name, i) => `${name} ${FACTS.roam.visits[i]} ${L === 'ja' ? '日' : 'dates'}`).join(', ')}`,
  draw: (b, L, { m, exit, layout }) => {
    const ja = L === 'ja';
    const { name, venues, names, visits } = FACTS.roam;
    const open = easeInOut(seg(b, 1, m.items[1]));
    let out = field(C.ink, layout.bottom + 24);
    out += slide(arrive(b, m.items[0], .7), 0, -170, rect(0, 48, W, 102, C.text)
      + txt(ja ? 'この人を追って巡った会場' : 'FOLLOWED ACROSS VENUES', 18, 70, 13, { f: 'ui', fill: C.cyan, max: 324 })
      + fitted(name, 18, 78, 324, 64, [52, 44, 36, 30, 24], {}));
    out += rect(0, 150, W, 98, C.blue);
    out += count(b, venues, 70, 228, 90, { from: m.items[1], land: m.land, max: 110 });
    out += txt(ja ? '会場を巡った' : 'venues visited', 144, 216, 24, { max: 200 });
    let middle = field(C.page, layout.bottom + 24);
    names.forEach((name, i) => {
      const { y, height } = layout.rows[i];
      middle += slide(arrive(b, spread([m.items[1] - .6, m.land], names.length, i)), i % 2 ? 380 : -380, 0,
        rect(0, y, W, height - 2, i % 2 ? C.white : C.page) + fitted(name, 18, y + 8, 266, height - 14, [28, 24, 20, 17, 14, 12], { fill: C.ink, middle: true }) + txt(`${visits[i]}${ja ? '日' : ' dates'}`, 342, y + height / 2 + 5, 13, { f: 'ui', fill: C.ink, anchor: 'end' }));
    });
    out += `<clipPath id="venue-opening"><rect x="0" y="248" width="360" height="${n2((layout.bottom - 248) * open)}"/></clipPath><g clip-path="url(#venue-opening)">${middle}</g>`;
    return fade(1 - exit, out);
  }
};
