const PREFECTURES = { 北海道: 'Hokkaido', 青森県: 'Aomori', 岩手県: 'Iwate', 宮城県: 'Miyagi', 秋田県: 'Akita', 山形県: 'Yamagata', 福島県: 'Fukushima', 茨城県: 'Ibaraki', 栃木県: 'Tochigi', 群馬県: 'Gunma', 埼玉県: 'Saitama', 千葉県: 'Chiba', 東京都: 'Tokyo', 神奈川県: 'Kanagawa', 新潟県: 'Niigata', 富山県: 'Toyama', 石川県: 'Ishikawa', 福井県: 'Fukui', 山梨県: 'Yamanashi', 長野県: 'Nagano', 岐阜県: 'Gifu', 静岡県: 'Shizuoka', 愛知県: 'Aichi', 三重県: 'Mie', 滋賀県: 'Shiga', 京都府: 'Kyoto', 大阪府: 'Osaka', 兵庫県: 'Hyogo', 奈良県: 'Nara', 和歌山県: 'Wakayama', 鳥取県: 'Tottori', 島根県: 'Shimane', 岡山県: 'Okayama', 広島県: 'Hiroshima', 山口県: 'Yamaguchi', 徳島県: 'Tokushima', 香川県: 'Kagawa', 愛媛県: 'Ehime', 高知県: 'Kochi', 福岡県: 'Fukuoka', 佐賀県: 'Saga', 長崎県: 'Nagasaki', 熊本県: 'Kumamoto', 大分県: 'Oita', 宮崎県: 'Miyazaki', 鹿児島県: 'Kagoshima', 沖縄県: 'Okinawa' };
const PLACE_COVERAGE = 0.9;

const locate = (place) => {
  if (!place) return null;
  const address = String(place.address ?? '').normalize('NFKC').replace(/^(日本国?[、,\s]*)?(〒?\s*\d{3}-?\d{4})?\s*/, '');
  const prefecture = String(place.prefecture ?? '').normalize('NFKC') || Object.keys(PREFECTURES).find((name) => address.startsWith(name)) || '';
  const country = String(place.country || (prefecture ? 'JP' : '')).toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return null;
  const rest = prefecture && address.startsWith(prefecture) ? address.slice(prefecture.length).trim() : '';
  const named = /^(?:四日市市|廿日市市|市川市|市原市|野々市市|大町市|十日町市|町田市|東村山市|武蔵村山市|羽村市|村上市|村山市|田村市|大村市|大和郡山市|蒲郡市|小郡市)/.exec(rest)?.[0];
  const city = place.city || named || /^(?:[^\d０-９市]{1,8}?|[^\d０-９市]{1,6}市)郡[^\d０-９]{1,7}?[町村]/.exec(rest)?.[0] || /^[^\d０-９\s]{1,7}?[市区]/.exec(rest)?.[0] || /^[^\d０-９\s]{1,7}?[町村]/.exec(rest)?.[0] || '';
  return { country, prefecture: country === 'JP' ? prefecture : '', city };
};

const derivePlaces = (rows, places = {}) => {
  const found = rows.filter((e) => e.venueId).map((e) => ({ e, at: locate(places[e.venueId]) }));
  const located = found.filter((x) => x.at);
  if (!located.length || located.length / rows.length < PLACE_COVERAGE) return null;
  const tally = (key) => [...groupBy(located.filter((x) => key(x.at)), (x) => key(x.at)).entries()].map(([name, list]) => ({ name, dates: new Set(list.map((x) => x.e.date)).size })).sort((a, b) => b.dates - a.dates || a.name.localeCompare(b.name));
  const complete = (list, part) => list.every((x) => x.at[part]);
  const home = located.filter((x) => x.at.country === 'JP');
  const countries = tally((at) => at.country);
  const prefectures = home.length && complete(home, 'prefecture') ? tally((at) => at.prefecture) : [];
  const cities = complete(located, 'city') ? tally((at) => `${at.country}/${at.prefecture}/${at.city}`).map((x) => ({ ...x, name: x.name.split('/').at(-1) })) : [];
  if (countries.length < 2 && prefectures.length < 2 && cities.length < 2) return null;
  return { countries, prefectures, cities, located: located.length, total: rows.length, ids: located.map((x) => x.e.id) };
};

const countryName = (code, L) => {
  try { return new Intl.DisplayNames([L], { type: 'region' }).of(code); } catch { return code; }
};

const HOME_REGIONS = [
  ['東京都', '神奈川県', '埼玉県', '千葉県', '茨城県', '栃木県', '群馬県'],
  ['北海道'],
  ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'],
  ['愛知県', '岐阜県', '三重県', '静岡県'],
  ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県'],
  ['大阪府', '京都府', '兵庫県', '奈良県', '滋賀県', '和歌山県'],
  ['岡山県', '広島県', '鳥取県', '島根県', '山口県'],
  ['香川県', '徳島県', '愛媛県', '高知県'],
  ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']
];
const regionOf = (at) => at.country !== 'JP' ? at.country : HOME_REGIONS.findIndex((names) => names.includes(at.prefecture));

const deriveTravel = (rows, places = {}) => {
  const located = rows.map((e) => ({ e, at: locate(places[e.venueId]) })).filter((x) => x.at && (x.at.country !== 'JP' || x.at.prefecture));
  if (!located.length || located.length / rows.length < PLACE_COVERAGE) return null;
  const regions = [...groupBy(located, (x) => regionOf(x.at)).values()].sort((a, b) => b.length - a.length);
  const away = regions.slice(1).flat();
  return { away: away.length, total: located.length, share: away.length / located.length, ids: away.map((x) => x.e.id) };
};
