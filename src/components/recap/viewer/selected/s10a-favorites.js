SCENES.favoriteSplit = {
  say: L => {
    const split = FACTS.favSplit;
    return L === 'ja' ? `お気に入り出演 ${split.withFav}件、出演なし ${split.withoutFav}件。出演者情報のある${FACTS.favoriteSplit.total}件。` : `With favorites: ${split.withFav} events. Without favorites: ${split.withoutFav}. Based on ${FACTS.favoriteSplit.total} events with performer data.`;
  },
  draw: (b, L, { m, height }) => {
    const ja = L === 'ja';
    const labels = ja ? ['お気に入りが出演', 'お気に入りの出演なし'] : ['With favorites', 'Without favorites'];
    const top = 166;
    const rowHeight = (height - top - 16) / 2;
    let out = field(C.blue);
    out += txt(ja ? 'お気に入りとの一年' : 'Your year with favorites', 18, 85, 24, { f: 'ui', fill: C.white, max: 324 });
    out += txt(FACTS.favorites.length ? (ja ? `出演者情報あり ${FACTS.favoriteSplit.total}件 · 件数を押して一覧へ` : `${FACTS.favoriteSplit.total} events with performer data · select a count`) : (ja ? `お気に入り未設定 · 出演者情報あり ${FACTS.favoriteSplit.total}件` : `No favorites set · ${FACTS.favoriteSplit.total} events with performer data`), 18, 114, 12, { f: 'ui', fill: C.white, max: 324 });
    let x = 18;
    const colors = [C.cyan, C.white, C.text];
    FACTS.favoriteSplit.categories.forEach((rows, i) => {
      const width = rows.length / FACTS.favoriteSplit.total * 324;
      out += rect(x, 134, width, 12, colors[i]);
      x += width;
      const y = top + i * rowHeight;
      const ink = i === 0 ? C.ink : C.white;
      const baseline = y + rowHeight * .68;
      const countSize = Math.min(108, rowHeight - 64, 194 / measure(String(rows.length), 1, 'num'));
      const text = txt(labels[i], 18, y + 30, 18, { f: 'ui', fill: ink, max: 324 }) + txt(String(rows.length), 18, baseline, countSize, { f: 'num', fill: ink }) + txt(ja ? '件のイベント' : 'events', 18, baseline + 24, 14, { f: 'ui', fill: ink }) + txt(`${Math.round(rows.length / FACTS.favoriteSplit.total * 100)}%`, 342, baseline, 48, { f: 'num', fill: ink, anchor: 'end' });
      const selection = { title: labels[i], ids: rows.map(row => row.id) };
      out += slide(arrive(b, spread(m.items, 2, i), .45), (i % 2 ? 1 : -1) * 360, 0, rect(0, y, W, rowHeight - 4, i === 0 ? C.cyan : C.ink) + `<g ${recordAttributes(selection)}>${text}</g>`);
    });
    return out;
  }
};
