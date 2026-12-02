import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.resetModules();
});

describe('readEventernote', () => {
  it('bounds time spent waiting behind stalled requests', async () => {
    vi.useFakeTimers();
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(delay => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), delay);
      return controller.signal;
    });
    vi.stubGlobal('fetch', vi.fn((_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('Timed out')), { once: true });
    })));
    const { readEventernote } = await import('../readEventernote');
    let settled = 0;
    const requests = Array.from({ length: 64 }, (_, index) =>
      readEventernote(`https://www.eventernote.com/events/${index}`)
        .catch(() => null).finally(() => settled++)
    );
    await vi.advanceTimersByTimeAsync(31000);
    const completed = settled;
    await vi.runAllTimersAsync();
    await Promise.all(requests);
    expect(completed).toBe(64);
  });

  it('shares simultaneous requests for the same URL and releases after completion', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockImplementation(async () => new Response('event'));
    vi.stubGlobal('fetch', fetch);
    const { readEventernote } = await import('../readEventernote');
    const first = readEventernote('https://www.eventernote.com/events/1');
    const second = readEventernote('https://www.eventernote.com/events/1');
    const both = Promise.all([first, second]);
    await vi.runAllTimersAsync();
    expect(await both).toEqual(['event', 'event']);
    expect(fetch).toHaveBeenCalledTimes(1);
    const third = readEventernote('https://www.eventernote.com/events/1');
    await vi.runAllTimersAsync();
    expect(await third).toBe('event');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
