import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchRegisteredEvents } from '../attendedEvents';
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
