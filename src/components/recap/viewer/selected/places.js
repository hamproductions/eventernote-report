const PREFECTURES = { 北海道: 'Hokkaido', 青森県: 'Aomori', 岩手県: 'Iwate', 宮城県: 'Miyagi', 秋田県: 'Akita', 山形県: 'Yamagata', 福島県: 'Fukushima', 茨城県: 'Ibaraki', 栃木県: 'Tochigi', 群馬県: 'Gunma', 埼玉県: 'Saitama', 千葉県: 'Chiba', 東京都: 'Tokyo', 神奈川県: 'Kanagawa', 新潟県: 'Niigata', 富山県: 'Toyama', 石川県: 'Ishikawa', 福井県: 'Fukui', 山梨県: 'Yamanashi', 長野県: 'Nagano', 岐阜県: 'Gifu', 静岡県: 'Shizuoka', 愛知県: 'Aichi', 三重県: 'Mie', 滋賀県: 'Shiga', 京都府: 'Kyoto', 大阪府: 'Osaka', 兵庫県: 'Hyogo', 奈良県: 'Nara', 和歌山県: 'Wakayama', 鳥取県: 'Tottori', 島根県: 'Shimane', 岡山県: 'Okayama', 広島県: 'Hiroshima', 山口県: 'Yamaguchi', 徳島県: 'Tokushima', 香川県: 'Kagawa', 愛媛県: 'Ehime', 高知県: 'Kochi', 福岡県: 'Fukuoka', 佐賀県: 'Saga', 長崎県: 'Nagasaki', 熊本県: 'Kumamoto', 大分県: 'Oita', 宮崎県: 'Miyazaki', 鹿児島県: 'Kagoshima', 沖縄県: 'Okinawa' };
const PLACE_COVERAGE = 0.9;

const locate = (place) => {
  if (!place) return null;
  const address = String(place.address ?? '').normalize('NFKC').replace(/^(日本国?[、,\s]*)?(〒?\s*\d{3}-?\d{4})?\s*/, '');
  const prefecture = String(place.prefecture ?? '').normalize('NFKC') || Object.keys(PREFECTURES).find((name) => address.startsWith(name)) || '';
  const country = String(place.country || (prefecture ? 'JP' : '')).toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return null;
  const rest = prefecture && address.startsWith(prefecture) ? address.slice(prefecture.length).trim() : '';
  const named = /^(?:四日市市|廿日市市|市川市|市原市|野々市市|大町市|十日町市|町田市|東村山市|武蔵村山市|羽村市|村上市|村山市|田村市|大村市)/.exec(rest)?.[0];
  const city = place.city || named || /^[^\d０-９]{1,8}?郡[^\d０-９]{1,7}?[町村]/.exec(rest)?.[0] || /^[^\d０-９\s]{1,7}?[市区]/.exec(rest)?.[0] || /^[^\d０-９\s]{1,7}?[町村]/.exec(rest)?.[0] || '';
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

const deriveTravel = (rows, places = {}, home) => {
  const base = locate(home);
  if (!base || (base.country === 'JP' && !base.prefecture)) return null;
  const locations = rows.map((e) => locate(places[e.venueId]));
  if (locations.some((at) => !at || (at.country === base.country && base.country === 'JP' && !at.prefecture))) return null;
  const away = locations.filter((at) => at.country !== base.country || (base.country === 'JP' && at.prefecture !== base.prefecture)).length;
  return { away, total: rows.length, share: away / rows.length };
};
