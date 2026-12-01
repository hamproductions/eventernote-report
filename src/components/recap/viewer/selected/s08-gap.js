SCENES.gap = {
  say: L => `${FACTS.roam.name}: ${FACTS.roam.venues} ${L === 'ja' ? '会場' : 'venues'}`,
  draw: (b, L, { m, exit }) => {
    const ja = L === 'ja';
    const { name, venues } = FACTS.roam;
    let out = field(C.blue);
    out += txt(ja ? 'この人を追って巡った会場' : 'FOLLOWED ACROSS VENUES', 18, 76, 13, { f: 'ui', max: 324 });
    out += fitted(name, 18, 86, 324, 62, [38, 32, 26, 20], { middle: true });
    out += count(b, venues, 72, 200, 72, { from: m.items[0], land: m.land, max: 116 });
    out += txt(ja ? '会場を巡った' : 'different venues', 144, 192, 24, { max: 200 });
    return field(C.ink) + fade(1 - exit, out);
  }
};
