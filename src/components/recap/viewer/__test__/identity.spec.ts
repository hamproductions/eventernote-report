import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const source = ['selected/places.js', 'selected/facts.js', 'primitives.js', 'selected/kit.js', 'selected/palettes.js', 'selected/identity.js'].map(read).join('\n');
const page: unknown = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : page), apply: () => page });
const typeOf = new Function(
  'LOG', 'ATTENDANCE', 'HOLIDAYS', 'TIMELINE', 'PALETTES', 'INITIAL', 'document', 'window',
  `${source}\nreturn resolveStandoutType(ATTENDANCE).id;`
);

interface Visit { date: string; venue?: string; actors?: string[] }
const ADDRESS: Record<string, string> = { 東京: '東京都渋谷区', 幕張: '千葉県千葉市', 横浜: '神奈川県横浜市', 大宮: '埼玉県さいたま市', 前橋: '群馬県前橋市', 大阪: '大阪府大阪市', 名古屋: '愛知県名古屋市' };
const VENUES = Object.keys(ADDRESS);
const saturday = (week: number) => new Date(Date.UTC(2026, 0, 10 + week * 7)).toISOString().slice(0, 10);
const tuesday = (week: number) => new Date(Date.UTC(2026, 0, 13 + week * 7)).toISOString().slice(0, 10);
const weekends = (count: number, visit: (week: number) => Omit<Visit, 'date'>): Visit[] =>
  Array.from({ length: count }, (_, week) => ({ date: saturday(week), ...visit(week) }));

const standout = (visits: Visit[], favorites: string[] = [], attendance: [string, number, number][] = []) => typeOf(
  {
    handle: 'demo', year: 2026, favorites, comparisonCutoff: '2025-12-27',
    events: visits.map(({ date, venue = '東京', actors = [] }, id) => ({ id, date, name: `Event ${id}`, venue, venueId: venue, actors: actors.map(name => ({ id: name, name })) })),
    places: Object.fromEntries(VENUES.map(name => [name, { address: ADDRESS[name] }]))
  },
  { status: 'ready', failed: 0, rows: attendance.map(([name, attended, total]) => ({ name, attended, total, rate: Math.round(attended / total * 100) })) },
  JSON.parse(read('holidays.json')), JSON.parse(read('selected.timeline.json')), {}, { locale: 'ja', theme: 'eventernote' }, page, page
);

it('does not call a fan of the Tokyo area a traveller', () => {
  expect(standout(weekends(40, week => ({ venue: VENUES[week % 5] })))).not.toBe('ensei');
});

it('calls someone a traveller who often leaves the main region', () => {
  expect(standout(weekends(40, week => ({ venue: week % 2 ? '大阪' : '東京' })))).toBe('ensei');
});

it('does not count two shows at one venue as hopping', () => {
  const twice = weekends(20, () => ({ venue: '幕張' })).flatMap(visit => [visit, visit]);
  expect(standout(twice)).not.toBe('hashigo');
  expect(standout(twice.map((visit, index) => ({ ...visit, venue: index % 2 ? '東京' : '幕張' })))).toBe('hashigo');
});

it('finds 社不 for someone out on weekdays far more often than others', () => {
  expect(standout([...weekends(20, () => ({})), ...Array.from({ length: 14 }, (_, week) => ({ date: tuesday(week) }))])).toBe('shafu');
});

it('finds 単推し for a fan of one group who also favours its members', () => {
  const members = ['Group', 'A', 'B', 'C', 'D'];
  expect(standout(weekends(40, week => ({ actors: week % 8 ? members : ['Other'] })), [...members, 'Other'])).toBe('single');
});

it('prefers おまいつ over DD when one favourite is hardly ever missed', () => {
  const visits = weekends(50, week => ({ actors: [`Artist ${week % 2 ? 0 : 1 + week % 12}`] }));
  const favorites = Array.from({ length: 13 }, (_, index) => `Artist ${index}`);
  expect(standout(visits, favorites)).toBe('dd');
  expect(standout(visits, favorites, [['Artist 0', 63, 71]])).toBe('omaitsu');
});
