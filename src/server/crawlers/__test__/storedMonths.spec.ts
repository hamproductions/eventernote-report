import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readEventernote } from '../readEventernote';
import { cache } from '../../services/cache';
import { fetchRegisteredList } from '../registeredEvents';
import { FakeEventernote, type FakeEvent } from './fakeEventernote';

vi.mock('../readEventernote', () => ({ readEventernote: vi.fn() }));
vi.mock('../../services/cache', () => {
  const stored = new Map<string, { value: unknown; until: number }>();
  return {
    cache: {
      get: (key: string) => {
        const entry = stored.get(key);
        return entry && Date.now() <= entry.until ? entry.value : null;
      },
      set: (key: string, value: unknown, seconds: number) => stored.set(key, { value, until: Date.now() + seconds * 1000 })
    }
  };
});

const HOUR = 60 * 60 * 1000;
const start = new Date('2026-12-29T20:00:00+09:00').getTime();
const at = (hours: number) => vi.setSystemTime(start + hours * HOUR);
let visitor = 0;
const register = (...events: FakeEvent[]) => {
  const site = new FakeEventernote(events, new Set(), new Set(), `Visitor${visitor}`);
  vi.mocked(readEventernote).mockImplementation(async url => site.read(url));
  return site;
};
const listed = async () => (await fetchRegisteredList(`Visitor${visitor}`, '2026-01-01', '2027-12-31')).events.map(({ name }) => name).sort();

beforeEach(() => {
  visitor += 1;
  vi.useFakeTimers({ toFake: ['Date'] });
  at(0);
});
afterEach(() => vi.useRealTimers());

describe('an event swapped for another one in the same month', () => {
  it.each([
    ['this month', '2026-12-31', 2],
    ['a month to come', '2027-02-11', 2],
    ['last month', '2026-11-28', 2],
    ['a month long past', '2026-03-14', 26]
  ])('is seen in %s', async (_label, date, hours) => {
    register({ id: 1, date }, { id: 2, date: '2026-06-01' });
    expect(await listed()).toEqual(['Event 1', 'Event 2']);
    register({ id: 3, date }, { id: 2, date: '2026-06-01' });
    at(hours);
    expect(await listed()).toEqual(['Event 2', 'Event 3']);
  });

  it('is seen two hours later when it was looked up just after the turn of the year', async () => {
    at(56);
    register({ id: 1, date: '2026-12-31' });
    await listed();
    register({ id: 3, date: '2026-12-31' });
    at(58);
    expect(await listed()).toEqual(['Event 3']);
  });

  it('costs no request more than the calendar itself', async () => {
    const months = Array.from({ length: 14 }, (_, index) => ({ id: index + 1, date: new Date(Date.UTC(2026, index, 14)).toISOString().slice(0, 10) }));
    const visits = [];
    for (const hours of [0, 0.5, 2, 4, 26, 28]) {
      at(hours);
      const now = months.map(event => ({ ...event, id: (hours >= 2 && event.id > 10) || (hours >= 26 && event.id === 3) ? event.id + 100 : event.id }));
      const site = register(...now);
      expect(await listed()).toEqual(now.map(({ id }) => `Event ${id}`).sort());
      visits.push(site.requests.length);
    }
    expect(visits).toEqual([1, 0, 1, 1, 1, 1]);
  });

  describe('when the page shows only the newest of many events', () => {
    const many = (month: string, count: number, first: number) => Array.from({ length: count }, (_, index) => ({ id: first + index, date: `${month}-${String(1 + index % 28).padStart(2, '0')}` }));
    const winter = [...many('2027-01', 28, 100), ...many('2026-12', 28, 200), ...many('2026-11', 20, 300)];
    const past = [...many('2026-06', 40, 400), ...many('2026-02', 9, 500)];
    const swap = (events: FakeEvent[], id: number) => events.map(event => event.id === id ? { ...event, id: 999 } : event);

    it('is seen in the months people still correct at the next visit, and in the older ones within a day', async () => {
      register(...winter, ...past);
      await listed();
      at(2);
      register(...swap(winter, 305), ...past);
      await listed();
      at(4);
      let site = register(...swap(winter, 305), ...swap(past, 503));
      expect(await listed()).toContain('Event 503');
      expect(site.requests).toEqual([expect.stringMatching(/\/events\?limit=86$/)]);
      at(27);
      site = register(...swap(winter, 305), ...swap(past, 503).map(event => event.id === 999 ? { ...event, id: 998 } : event));
      const names = await listed();
      expect(names).toContain('Event 998');
      expect(names).toContain('Event 999');
      expect(names).not.toContain('Event 503');
      expect(names).toHaveLength(winter.length + past.length);
      expect(site.requests).toEqual([expect.stringMatching(/\/events\?limit=135$/)]);
    });

    it('never asks for a huge page', async () => {
      register(...winter, ...many('2026-06', 400, 1000));
      await listed();
      at(2);
      const site = register(...winter, ...many('2026-06', 400, 1000));
      expect(await listed()).toHaveLength(winter.length + 400);
      expect(site.requests).toEqual([expect.stringMatching(/\/events\?limit=300$/)]);
    });
  });

  it('keeps the months the version before had stored', async () => {
    const events = Array.from({ length: 40 }, (_, index) => ({ id: index + 1, date: `2026-${index < 35 ? '12' : '03'}-${String(1 + index % 28).padStart(2, '0')}` }));
    const march = { name: 'Event stored', href: '/events/stored', date: '2026-03-08 (日)' };
    cache.set(`registered-month-v1:visitor${visitor}:2026-03`, { count: 5, events: Array.from({ length: 5 }, () => march) }, 7 * 24 * 60 * 60);
    const site = register(...events);
    expect((await listed()).filter(name => name === 'Event stored')).toHaveLength(5);
    expect(site.requests.some(url => url.includes('month=3'))).toBe(false);
  });

  it('trusts no month on the page in which Eventernote left an event out and repeated others', async () => {
    register({ id: 1, date: '2026-12-01' }, { id: 2, date: '2026-12-02' }, { id: 3, date: '2026-12-03' });
    await listed();
    at(2);
    const site = new FakeEventernote([{ id: 1, date: '2026-12-01' }, { id: 2, date: '2026-12-02' }, { id: 3, date: '2026-12-03' }], new Set([2]), new Set([2]), `Visitor${visitor}`);
    vi.mocked(readEventernote).mockImplementation(async url => site.read(url));
    expect(await listed()).toEqual(['Event 1', 'Event 2', 'Event 3']);
    expect(site.requests).toHaveLength(1);
  });

  it('follows an event to its new day, in the same month and in another one', async () => {
    const dates = async () => (await fetchRegisteredList(`Visitor${visitor}`, '2026-01-01', '2027-12-31')).events.map(({ date }) => date.slice(0, 10));
    register({ id: 1, date: '2026-12-20' }, { id: 2, date: '2026-11-20' });
    await dates();
    at(2);
    register({ id: 1, date: '2026-12-21' }, { id: 2, date: '2026-11-20' });
    expect(await dates()).toEqual(['2026-12-21', '2026-11-20']);
    at(4);
    const site = register({ id: 1, date: '2026-11-21' }, { id: 2, date: '2026-12-22' });
    expect(await dates()).toEqual(['2026-12-22', '2026-11-21']);
    expect(site.requests).toHaveLength(1);
  });
});
