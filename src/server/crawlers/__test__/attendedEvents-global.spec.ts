import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchRegisteredEvents } from '../attendedEvents';
import { readEventernote } from '../readEventernote';
import { cache } from '../../services/cache';

vi.mock('../readEventernote', () => ({ readEventernote: vi.fn() }));
vi.mock('../../services/cache', () => ({ cache: { get: () => null, set: vi.fn() } }));

const calendar = '<html><head><title>Exampleの参加イベント一覧 (4)</title></head><body><a href="/users/Example/events/?year=2026&month=1">4</a></body></html>';
const row = (id: number, suffix = '') => `<li>
  <div class="date"><p>2026-01-0${id} (木)</p></div>
  <div class="event"><h4><a href="/events/${id}${suffix}">Example concert ${id}</a></h4></div>
  <div class="place"><a href="/places/1">Example hall</a></div>
</li>`;
const list = (rows: string[]) => `<div class="gb_event_list clearfix"><ul>${rows.join('')}</ul></div>`;
const complete = list([row(1), row(2), row(3), row(4)]);
const incomplete = list([row(1), row(2), row(4), row(2, '?duplicate=1')]);

beforeEach(() => {
  vi.mocked(readEventernote).mockReset();
  vi.mocked(cache.set).mockClear();
});

describe('global attendance completeness', () => {
  it('waits and retries missing IDs before caching a complete global list', async () => {
    const requestedAt: number[] = [];
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (!url.includes('?limit=')) return calendar;
      requestedAt.push(performance.now());
      return requestedAt.length === 1 ? incomplete : complete;
    });
    const events = await fetchRegisteredEvents('Example');
    expect(events.map(event => event.href)).toEqual(['/events/4', '/events/3', '/events/2', '/events/1']);
    expect(readEventernote).toHaveBeenCalledTimes(3);
    expect(requestedAt[1] - requestedAt[0]).toBeGreaterThanOrEqual(950);
    expect(cache.set).toHaveBeenCalledWith('registered-events-v2:Example:all:all', events, 3600);
  });

  it('never caches an incomplete global answer when bounded retries and the month fallback fail', async () => {
    vi.mocked(readEventernote).mockImplementation(async url => {
      if (url.includes('year=')) throw new Error('Month unavailable');
      return url.includes('?limit=') ? incomplete : calendar;
    });
    await expect(fetchRegisteredEvents('Example')).rejects.toThrow('Month unavailable');
    expect(readEventernote).toHaveBeenCalledTimes(5);
    expect(cache.set).not.toHaveBeenCalled();
  });
});
