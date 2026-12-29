import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FakeEventernote } from '../../src/server/crawlers/__test__/fakeEventernote';

const output = resolve('qa-results');
await mkdir(output, { recursive: true });
const user = 'qa-global-current';
const events = Array.from({ length: 25 }, (_, index) => ({
  id: 1000 + index,
  date: new Date(Date.UTC(2024, index, 1)).toISOString().slice(0, 10)
}));
events.push({ id: 9001, date: '2026-01-15' });
const upstream = new FakeEventernote(events, new Set([9001]), new Set(), user);
const broken = upstream.read(`https://www.eventernote.com/users/${user}/events?limit=10000`);
const rawIds = [...broken.matchAll(/href="\/events\/(\d+)"/g)].map(match => match[1]);
assert.equal(rawIds.length, 26);
assert.equal(new Set(rawIds).size, 25);
const requests: string[] = [];
const fixture = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    requests.push(url.pathname + url.search);
    return new Response(upstream.read(request.url), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
});
const reservation = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
const port = reservation.port;
reservation.stop(true);
const namespace = `qa-global-${crypto.randomUUID()}`;
const server = Bun.spawn([process.execPath, '--preload', './tools/qa/current-global-transport.ts', 'src/server/index.ts'], {
  stdout: 'pipe',
  stderr: 'pipe',
  env: {
    PATH: process.env.PATH,
    NODE_ENV: 'production',
    DO_NOT_TRACK: '1',
    PORT: String(port),
    QA_FIXTURE_ORIGIN: `http://127.0.0.1:${fixture.port}`,
    EVENTERNOTE_CACHE_NAMESPACE: namespace
  }
});
const logs = Promise.all([new Response(server.stdout).text(), new Response(server.stderr).text()]);
const origin = `http://127.0.0.1:${port}`;
const result: Record<string, unknown> = {
  at: new Date().toISOString(),
  productRevision: '27e1262e9f73ebe41253a8c6059d141d77d52f24',
  transport: 'Actual production Elysia API with synthetic upstream HTTP and isolated persistent cache',
  suppliedGlobalRows: rawIds.length,
  suppliedGlobalUniqueIds: new Set(rawIds).size,
  expected: events.length,
  requests
};
try {
  const deadline = Date.now() + 20000;
  while (true) {
    if (server.exitCode !== null) throw new Error('Production server exited before readiness');
    if (await fetch(origin + '/health').then(response => response.ok).catch(() => false)) break;
    assert.ok(Date.now() < deadline, 'Production server did not become ready');
    await Bun.sleep(100);
  }
  const url = `${origin}/api/events/user/${user}?includeArtists=0`;
  const first = await fetch(url).then(response => response.json());
  assert.equal(first.success, true);
  assert.equal(first.data.totalCount, 26);
  assert.equal(first.data.missing, 0);
  assert.equal(first.data.unread, 0);
  assert.equal(new Set(first.data.events.map((event: { href: string }) => event.href)).size, 26);
  assert.ok(first.data.events.some((event: { href: string }) => event.href === '/events/9001'));
  assert.ok(requests.some(path => path.includes('limit=10000') && !path.includes('year=')));
  assert.ok(requests.some(path => path.includes('year=2026') && path.includes('month=1')));
  const reads = requests.length;
  const second = await fetch(url).then(response => response.json());
  assert.deepEqual(second.data.events, first.data.events);
  assert.equal(requests.length, reads);
  const key = `registered-events-v4:${user}:all:all`;
  const filename = createHash('sha256').update(key).digest('hex') + '.json';
  const persisted = JSON.parse(await readFile(resolve('.cache', namespace, filename), 'utf8'));
  assert.equal(persisted.data.events.length, 26);
  assert.equal(persisted.data.missing, 0);
  result.first = first;
  result.second = second;
  result.cacheReadWithoutUpstream = true;
  result.persistedCount = persisted.data.events.length;
  result.pass = true;
} catch (error) {
  result.error = error instanceof Error ? error.stack : String(error);
  throw error;
} finally {
  if (server.exitCode === null) {
    server.kill('SIGTERM');
    const deadline = setTimeout(() => server.kill('SIGKILL'), 3000);
    try { await server.exited; } finally { clearTimeout(deadline); }
  }
  fixture.stop(true);
  result.serverLogs = await logs;
  await writeFile(resolve(output, 'current-global-runtime.json'), JSON.stringify(result, null, 2) + '\n');
}
console.log(JSON.stringify({ pass: result.pass, suppliedRows: 26, suppliedUnique: 25, actual: 26, cached: true }));
