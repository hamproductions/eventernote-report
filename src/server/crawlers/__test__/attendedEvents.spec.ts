import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchArtistCatalog } from '../artistCatalog';
import { fetchAttendedList } from '../attendedEvents';
import { MissingPage, readEventernote } from '../readEventernote';
import { fetchFirstList, fetchRegisteredEvents, fetchRegisteredList } from '../registeredEvents';
import { fetchUserProfile } from '../userProfile';
import { FakeEventernote, type FakeEvent } from './fakeEventernote';

vi.mock('../readEventernote', async original => ({ ...await original<typeof import('../readEventernote')>(), readEventernote: vi.fn() }));
vi.mock('../../services/cache', () => ({ cache: { get: () => null, set: vi.fn() } }));

const serve = (site: FakeEventernote) =>
  vi.mocked(readEventernote).mockImplementation(async url => site.read(url));
const january = (count: number): FakeEvent[] => Array.from({ length: count }, (_, index) => ({
  id: index + 1,
  date: `2026-01-${String(index + 1).padStart(2, '0')}`,
  artists: [7]
}));
const ids = (events: { href: string }[]) => events.map(event => Number(event.href.split('/').pop())).sort((a, b) => a - b);

beforeEach(() => {
  vi.useRealTimers();
  vi.mocked(readEventernote).mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('attendance calendar', () => {
  it.each(['DemoUser', 'demouser', 'DEMOUSER'])('accepts canonical profile links for %s', async user => {
    serve(new FakeEventernote(january(1)));
    expect(ids(await fetchRegisteredEvents(user, '2026-01-01', '2026-12-31'))).toEqual([1]);
  });

  it('rejects calendar links for a different profile', async () => {
    serve(new FakeEventernote(january(1)));
    await expect(fetchRegisteredEvents('OtherUser', '2026-01-01', '2026-12-31'))
      .rejects.toThrow('Attendance calendar does not reconcile with registrations');
  });

  it('fails when no month can be read', async () => {
    const site = new FakeEventernote(january(1));
    site.rowsShown = 0;
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (url.includes('year=')) throw new Error('Eventernote returned HTTP 500');
      return site.read(url);
    });
    await expect(fetchRegisteredEvents('DemoUser', '2026-01-01', '2026-12-31')).rejects.toThrow('HTTP 500');
  });

  it('keeps the other months when one cannot be read', async () => {
    const site = new FakeEventernote([...january(3), { id: 9, date: '2026-02-03' }]);
    site.rowsShown = 0;
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (url.includes('month=1&')) throw new Error('Eventernote returned HTTP 500');
      return site.read(url);
    });
    const list = await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31');
    expect(ids(list.events)).toEqual([9]);
    expect(list.missing).toBe(3);
  });

  it('reads a month again that failed once', async () => {
    const site = new FakeEventernote([...january(1), { id: 9, date: '2026-02-03' }]);
    let failed = false;
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (url.includes('month=1&') && !failed) {
        failed = true;
        throw new Error('Eventernote returned HTTP 503');
      }
      return site.read(url);
    });
    expect((await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31')).events).toHaveLength(2);
  });

  it('counts the only event of a month as missing when Eventernote never shows it', async () => {
    serve(new FakeEventernote([...january(3), { id: 9, date: '2026-02-03' }], new Set([9]), new Set([9])));
    const list = await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31');
    expect(list.events).toHaveLength(3);
    expect(list.missing).toBe(1);
  });
});

describe('events that Eventernote leaves out of its lists', () => {
  it('finds every dropped event of a month', async () => {
    const site = new FakeEventernote(january(23), new Set([1, 2, 9, 14, 15, 23]));
    serve(site);
    const { events, missing } = await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31');
    expect(ids(events)).toEqual(ids(january(23).map(({ id }) => ({ href: `/events/${id}` }))));
    expect(missing).toBe(0);
    expect(site.requests.length).toBeLessThan(26);
  });

  it('shows the first list while it still looks for the rest', async () => {
    const site = new FakeEventernote(january(16), new Set([4, 9]));
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (!url.includes('limit=16')) await new Promise(resolve => setTimeout(resolve, 150));
      return site.read(url);
    });
    const first = await fetchFirstList('DemoUser', '2026-01-01', '2026-12-31');
    expect(first).toMatchObject({ searching: 2, missing: 0 });
    expect(first.events).toHaveLength(14);
    expect((await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31')).events).toHaveLength(16);
  });

  it('finds them in the whole history too', async () => {
    const events = Array.from({ length: 300 }, (_, index) => ({
      id: index + 1,
      date: `${2000 + Math.floor(index / 10)}-${String((index % 10) + 1).padStart(2, '0')}-15`
    }));
    serve(new FakeEventernote(events, new Set([3, 77, 78, 250])));
    const list = await fetchRegisteredList('DemoUser');
    expect(list.events).toHaveLength(300);
    expect(list.missing).toBe(0);
  });

  it('says how many it could not find', async () => {
    serve(new FakeEventernote(january(8), new Set([4]), new Set([4])));
    const { events, missing } = await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31');
    expect(ids(events)).toEqual([1, 2, 3, 5, 6, 7, 8]);
    expect(missing).toBe(1);
  });

  it('tells events that Eventernote never shows from events that could not be read', async () => {
    const lost = Array.from({ length: 7 }, (_, index) => index * 4 + 1);
    const events = [...january(30), ...january(30).map(event => ({ ...event, id: event.id + 100, date: event.date.replace('-01-', '-03-') }))];
    serve(new FakeEventernote(events, new Set(lost), new Set(lost)));
    expect(await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31')).toMatchObject({ missing: 7, unread: 0 });

    const site = new FakeEventernote(events, new Set(lost), new Set(lost));
    site.rowsShown = 0;
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (url.includes('month=3&')) throw new Error('Eventernote returned HTTP 503');
      return site.read(url);
    });
    expect(await fetchRegisteredList('DemoUser', '2026-01-01', '2026-12-31')).toMatchObject({ missing: 37, unread: 30 });
  });

  it('finds them in artist lists', async () => {
    serve(new FakeEventernote(january(20), new Set([5, 6, 20])));
    expect((await fetchArtistCatalog('/actors/a/7')).events).toHaveLength(20);
  });

  it('knows an artist who has no event yet', async () => {
    vi.mocked(readEventernote).mockResolvedValue('<div class="span8 page"><h2>Artist 9のイベント・ライブ情報一覧</h2><p>イベント情報はありません。</p></div>');
    expect(await fetchArtistCatalog('/actors/a/9', '2026-01-01', '2026-12-31')).toEqual({ name: 'Artist 9', events: [] });
  });

  it('does not take a broken artist page for an artist without events', async () => {
    vi.mocked(readEventernote).mockResolvedValue('<div class="span8 page"><h2>Artist 9のイベント・ライブ情報一覧</h2></div>');
    await expect(fetchArtistCatalog('/actors/a/9')).rejects.toThrow('Artist catalog not found');
  });

  it('reads four artist lists at once, lets forty wait and refuses the rest', async () => {
    const site = new FakeEventernote(january(1));
    const open: (() => void)[] = [];
    vi.mocked(readEventernote).mockImplementation(url => new Promise(resolve => open.push(() => resolve(site.read(url)))));
    const lists = Array.from({ length: 45 }, (_, index) => fetchArtistCatalog(`/actors/a/${100 + index}`));
    await expect(lists[44]).rejects.toThrow('Too many artist lists are waiting');
    expect(open).toHaveLength(4);
    for (let read = 0; read < 44; read++) {
      await vi.waitFor(() => expect(open.length).toBeGreaterThan(0));
      open.shift()!();
    }
    expect(await Promise.all(lists.slice(0, 44))).toHaveLength(44);
    vi.mocked(readEventernote).mockImplementation(async url => site.read(url));
    expect((await fetchArtistCatalog('/actors/a/200')).name).toBe('Artist 200');
  });

  it('refuses an artist total that would be too low', async () => {
    serve(new FakeEventernote([...january(10), { id: 50, date: '2025-05-05', artists: [7] }], new Set([5]), new Set([5])));
    await expect(fetchArtistCatalog('/actors/a/7', '2026-01-01', '2026-12-31')).rejects.toThrow('Artist catalog is incomplete');
  });
});

describe('event pages', () => {
  const answer = (id: number, ...pages: (string | Error)[]) => {
    const site = new FakeEventernote(january(3));
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (!url.endsWith(`/events/${id}`)) return site.read(url);
      const next = pages.length ? pages.shift()! : site.read(url);
      if (next instanceof Error) throw next;
      return next;
    });
    return site;
  };
  const outdated = new FakeEventernote([{ id: 2, date: '2025-12-31' }]).read('https://www.eventernote.com/events/2');

  it.each([
    ['fails once', new Error('HTTP 502')],
    ['is out of date', outdated]
  ])('reads a page again when it %s', async (_, first) => {
    answer(2, first);
    const { events, unverified } = await fetchAttendedList('DemoUser', '2026-01-01', '2026-12-31');
    expect(events.every(event => event.artists.length === 1)).toBe(true);
    expect(unverified).toBe(0);
  });

  it('reads a page in a second round after Eventernote was down', async () => {
    vi.useFakeTimers();
    answer(2, new Error('HTTP 502'), new Error('HTTP 502'));
    const request = fetchAttendedList('DemoUser', '2026-01-01', '2026-12-31');
    await vi.runAllTimersAsync();
    expect((await request).unverified).toBe(0);
  });

  it('keeps the report when one page cannot be read, and says so', async () => {
    vi.useFakeTimers();
    answer(2, ...Array.from({ length: 4 }, () => new Error('HTTP 502')));
    const request = fetchAttendedList('DemoUser', '2026-01-01', '2026-12-31');
    await vi.runAllTimersAsync();
    const { events, unverified, unread } = await request;
    expect(ids(events)).toEqual([1, 2, 3]);
    expect({ unverified, unread }).toEqual({ unverified: 1, unread: 1 });
    expect(events.find(event => event.href === '/events/2')?.detailsMissing).toBe(true);
  });

  it.each([
    ['is gone', new MissingPage('Eventernote returned HTTP 404')],
    ['has no date', '<div class="span8 page"><h2>Event 2</h2></div>']
  ])('does not promise that another try helps when a page %s', async (_, page) => {
    vi.useFakeTimers();
    answer(2, ...Array.from({ length: 4 }, () => page));
    const request = fetchAttendedList('DemoUser', '2026-01-01', '2026-12-31');
    await vi.runAllTimersAsync();
    expect(await request).toMatchObject({ unverified: 1, unread: 0 });
  });
});

it('reads the ID without the display name from Eventernote’s broken heading', async () => {
  serve(new FakeEventernote(january(1)));
  expect(await fetchUserProfile('DemoUser')).toMatchObject({ username: 'DemoUser', displayName: 'Demo' });
});
