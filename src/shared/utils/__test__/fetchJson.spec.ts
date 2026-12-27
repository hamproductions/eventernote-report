import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fetchJson } from '../fetchJson';

const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const answers = (...list: (Response | Error)[]) => {
  const fetch = vi.fn(async () => {
    const next = list.shift()!;
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const read = async (url = '/api/x') => {
  const result = fetchJson<{ data: number }>(url, 'Could not load').catch((error: Error) => error);
  await vi.runAllTimersAsync();
  return result;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('navigator', { onLine: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ['the connection is lost', new TypeError('Failed to fetch')],
  ['the answer breaks off in the middle', new Response('{"success":true,"da')],
  ['the proxy gives up', new Response('<html>', { status: 504 })],
  ['too many requests were sent', json({ success: false }, 429, { 'Retry-After': '3' })]
])('asks again when %s', async (_, first) => {
  answers(first, json({ success: true, data: 1 }));
  expect(await read()).toEqual({ success: true, data: 1 });
});

it('keeps asking while the server still works, without starting over', async () => {
  const fetch = answers(json({ pending: true }, 202), json({ pending: true }, 202), json({ success: true, data: 1 }));
  await read('/api/x?refresh=1&wait=1');
  expect(fetch.mock.calls.map(call => (call as unknown as string[])[0])).toEqual(['/api/x?refresh=1&wait=1', '/api/x?wait=1', '/api/x?wait=1']);
});

it('shows an error of the server at once', async () => {
  const fetch = answers(json({ success: false, error: 'Eventernote returned HTTP 404' }));
  expect(await read()).toEqual(new Error('Eventernote returned HTTP 404'));
  expect(fetch).toHaveBeenCalledTimes(1);
});
