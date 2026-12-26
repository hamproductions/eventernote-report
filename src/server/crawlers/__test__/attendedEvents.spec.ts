import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAttendedEvents, fetchRegisteredEvents } from '../attendedEvents';
import { readEventernote } from '../readEventernote';

vi.mock('../readEventernote', () => ({ readEventernote: vi.fn() }));
vi.mock('../../services/cache', () => ({ cache: { get: () => null, set: vi.fn() } }));

const calendar = '<html><head><title>Demoの参加イベント一覧 (1)</title></head><body><a href="/users/DemoUser/events/?year=2026&month=1">1</a></body></html>';
const month = `<div class="gb_event_list clearfix"><ul><li>
  <div class="date"><p>2026-01-01 (木)</p></div>
  <div class="event"><h4><a href="/events/1">Event</a></h4></div>
  <div class="place"><a href="/places/1">Venue</a></div>
</li></ul></div>`;

beforeEach(() => {
  vi.mocked(readEventernote).mockReset();
  vi.mocked(readEventernote).mockImplementation(async url =>
    url.includes('year=') ? month : calendar
  );
});

describe('attendance calendar reconciliation', () => {
  it.each(['DemoUser', 'demouser', 'DEMOUSER'])('accepts canonical profile links for %s', async user => {
    const events = await fetchRegisteredEvents(user, '2026-01-01', '2026-12-31');
    expect(events.map(event => event.href)).toEqual(['/events/1']);
    expect(readEventernote).toHaveBeenLastCalledWith(
      'https://www.eventernote.com/users/DemoUser/events/?year=2026&month=1&limit=10000', 2
    );
  });

  it('rejects calendar links for a different profile', async () => {
    await expect(fetchRegisteredEvents('OtherUser', '2026-01-01', '2026-12-31'))
      .rejects.toThrow('Attendance calendar does not reconcile with registrations');
  });

  it('rejects an incomplete month instead of caching partial attendance', async () => {
    vi.mocked(readEventernote).mockImplementation(async url =>
      url.includes('year=') ? '<html></html>' : calendar
    );
    await expect(fetchRegisteredEvents('DemoUser', '2026-01-01', '2026-12-31'))
      .rejects.toThrow('Incomplete attendance month');
  });
});

describe('event pages', () => {
  const page = (date: string) => `<div class="span8 page"><h2>Event</h2></div><table class="table">
    <tr><td>開催日時</td><td>${date}</td></tr><tr><td>開催場所</td><td>Venue</td></tr></table>`;
  const answer = (...pages: (string | Error)[]) =>
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (!url.includes('/events/1')) return url.includes('year=') ? month : calendar;
      const next = pages.shift();
      if (!next || next instanceof Error) throw next ?? new Error('No more pages');
      return next;
    });

  it.each([
    ['fails once', new Error('HTTP 502')],
    ['is out of date', page('2025-12-31')]
  ])('reads a page again when it %s', async (_, first) => {
    answer(first, page('2026-01-01'));
    const events = await fetchAttendedEvents('DemoUser', { startDate: '2026-01-01', endDate: '2026-12-31' });
    expect(events.map(event => event.name)).toEqual(['Event']);
  });

  it('still refuses a date that never matches', async () => {
    answer(page('2025-12-31'), page('2025-12-31'));
    await expect(fetchAttendedEvents('DemoUser', { startDate: '2026-01-01', endDate: '2026-12-31' }))
      .rejects.toThrow('Event date mismatch');
  });
});
