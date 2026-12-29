import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FakeEventernote, type FakeEvent } from '../../src/server/crawlers/__test__/fakeEventernote';

const output = resolve('qa-results');
await mkdir(output, { recursive: true });
process.env.EVENTERNOTE_CACHE_NAMESPACE = 'requests-' + crypto.randomUUID();
const nativeFetch = globalThis.fetch.bind(globalThis);
const NativeDate = Date;
let delta = 0;
const at = (hours: number) => {
  delta = Date.parse('2026-12-29T12:00:00+09:00') + hours * 3600000 - NativeDate.now();
};
globalThis.Date = class extends NativeDate {
  constructor(...args: any[]) {
    if (args.length) super(...args);
    else super(NativeDate.now() + delta);
  }
  static now() { return NativeDate.now() + delta; }
} as DateConstructor;

let site: FakeEventernote;
const requests: string[] = [];
const fixture = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    requests.push(url.pathname + url.search);
    if (!url.search) url.searchParams.set('limit', '30');
    const html = site.read(url.href).replace('</body></html>', '') + '</body></html>';
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
});
globalThis.fetch = ((input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  assert.equal(url.origin, 'https://www.eventernote.com');
  return nativeFetch('http://127.0.0.1:' + fixture.port + url.pathname + url.search, init);
}) as typeof fetch;

const events: FakeEvent[] = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1,
  date: new Date(Date.UTC(2026, index, 14)).toISOString().slice(0, 10)
}));
const changes = (hour: number) => events.map(row => {
  if (hour >= 2 && [11, 12, 13, 14].includes(row.id)) return { ...row, id: row.id + 100 };
  if (hour >= 26 && row.id === 3) return { ...row, id: 103 };
  return row;
});
const results: Record<string, any[]> = {};
let failed = false;
try {
  for (const [name, path] of [['deployed', '.qa/deployed'], ['proposed', '.qa/proposed'], ['candidate', '.']]) {
    const { fetchRegisteredList } = await import(resolve(path, 'src/server/crawlers/registeredEvents.ts'));
    const user = 'Calendar_' + name;
    const steps = results[name] = [] as any[];
    for (const hour of [0, 0.5, 2, 4, 26, 28]) {
      at(hour);
      const rows = changes(hour);
      site = new FakeEventernote(rows, new Set(), new Set(), user);
      requests.length = 0;
      const list = await fetchRegisteredList(user, '2026-01-01', '2027-12-31');
      const actual = list.events.map((event: any) => Number(event.href.split('/').pop())).sort((a: number, b: number) => a - b);
      const expected = rows.map(row => row.id).sort((a, b) => a - b);
      const correct = JSON.stringify(actual) === JSON.stringify(expected) && list.missing === 0 && list.unread === 0;
      const reads = requests.length;
      const step = { hour, actual, expected, correct, reads, urls: [...requests] };
      if (name === 'candidate' && (!correct || reads > results.deployed[steps.length].reads)) failed = true;
      steps.push(step);
      console.log({ name, hour, reads, correct });
    }
  }
} finally {
  fixture.stop(true);
  await writeFile(resolve(output, 'month-requests.json'), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(failed, false, 'Every refresh must return the right registrations within the deployed request count');
process.exit(0);
