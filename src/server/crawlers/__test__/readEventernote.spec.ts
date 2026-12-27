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

  it('finishes a long queue on a slow day instead of dropping requests', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 1500));
      return new Response('event');
    }));
    const { readEventernote } = await import('../readEventernote');
    const requests = Promise.allSettled(Array.from({ length: 120 }, (_, index) =>
      readEventernote(`https://www.eventernote.com/events/${index}`)
    ));
    await vi.runAllTimersAsync();
    expect((await requests).filter(result => result.status === 'rejected')).toHaveLength(0);
  });

  it('tries again after a server error but not after a missing page', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 502 }))
      .mockResolvedValueOnce(new Response('event'))
      .mockResolvedValueOnce(new Response('', { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    const { readEventernote } = await import('../readEventernote');
    const recovered = readEventernote('https://www.eventernote.com/events/1');
    await vi.runAllTimersAsync();
    expect(await recovered).toBe('event');
    const missing = expect(readEventernote('https://www.eventernote.com/users/nobody')).rejects.toThrow('HTTP 404');
    await vi.runAllTimersAsync();
    await missing;
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('survives a moment in which every request fails', async () => {
    vi.useFakeTimers();
    let count = 0;
    vi.stubGlobal('fetch', vi.fn(async () => ++count <= 6 ? new Response('', { status: 502 }) : new Response('event')));
    const { readEventernote } = await import('../readEventernote');
    const requests = Promise.allSettled(Array.from({ length: 30 }, (_, index) =>
      readEventernote(`https://www.eventernote.com/events/${index}`)
    ));
    await vi.runAllTimersAsync();
    expect((await requests).filter(result => result.status === 'rejected')).toHaveLength(0);
  });

  it('waits and goes on when Eventernote refuses once', async () => {
    vi.useFakeTimers();
    let count = 0;
    const fetch = vi.fn(async () => ++count === 1 ? new Response('', { status: 429 }) : new Response('event'));
    vi.stubGlobal('fetch', fetch);
    const { readEventernote } = await import('../readEventernote');
    const requests = Promise.allSettled(Array.from({ length: 20 }, (_, index) =>
      readEventernote(`https://www.eventernote.com/events/${index}`)
    ));
    await vi.advanceTimersByTimeAsync(8000);
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(4);
    await vi.runAllTimersAsync();
    expect((await requests).filter(result => result.status === 'rejected')).toHaveLength(0);
  });

  it('gives up when Eventernote keeps refusing', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => new Response('', { status: 429 }));
    vi.stubGlobal('fetch', fetch);
    const { readEventernote } = await import('../readEventernote');
    const requests = Promise.allSettled(Array.from({ length: 40 }, (_, index) =>
      readEventernote(`https://www.eventernote.com/events/${index}`)
    ));
    await vi.runAllTimersAsync();
    expect((await requests).every(result => result.status === 'rejected')).toBe(true);
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(12);
  });
});
