import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readEventernote } from '../readEventernote';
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

  it('does not ask for months long past again within the day', async () => {
    register({ id: 1, date: '2026-03-14' });
    await listed();
    const site = register({ id: 1, date: '2026-03-14' });
    at(2);
    expect(await listed()).toEqual(['Event 1']);
    expect(site.requests).toHaveLength(1);
  });
});
