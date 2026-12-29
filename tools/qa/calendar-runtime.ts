import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const output = resolve('qa-results');
await mkdir(output, { recursive: true });
const source = 'src/server/crawlers/attendedEvents.ts';
const candidate = await readFile(source);
execFileSync('git', ['diff', '--exit-code', '--', source]);
const original = execFileSync('git', ['show', `HEAD^:${source}`]);
const row = (id: number, suffix = '') => `<li><div class="date"><p>2026-01-0${id} (木)</p></div><div class="event"><h4><a href="/events/${id}${suffix}">Example concert ${id}</a></h4></div><div class="place"><a href="/places/1">Example hall</a></div></li>`;
const list = (rows: string[]) => `<div class="gb_event_list clearfix"><ul>${rows.join('')}</ul></div>`;
const complete = list([row(1), row(2), row(3), row(4)]);
const incomplete = list([row(1), row(2), row(4), row(2, '?duplicate=1')]);
let phase = '';
let requests: { path: string; at: number }[] = [];
const fixture = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    requests.push({ path: url.pathname + url.search, at: performance.now() });
    if (url.searchParams.has('year')) return new Response('Month unavailable', { status: 503 });
    if (url.searchParams.has('limit')) {
      const count = requests.filter(item => item.path.includes('?limit=') && item.path.includes('/Example/')).length;
      return new Response(phase === 'after' && !url.pathname.includes('Incomplete') && count > 1 ? complete : incomplete);
    }
    const user = url.pathname.split('/')[2];
    return new Response(`<html><head><title>Exampleの参加イベント一覧 (4)</title></head><body><a href="/users/${user}/events/?year=2026&month=1">4</a></body></html>`);
  }
});
let server: ReturnType<typeof spawn> | undefined;
const results: { at: string; transport: string; cleanupOfExitedChild: boolean; cases: unknown[] } = {
  at: new Date().toISOString(),
  transport: 'Synthetic upstream over local HTTP; actual production Elysia server and persistent cache',
  cleanupOfExitedChild: false,
  cases: []
};
const until = async (check: () => Promise<boolean>) => {
  const limit = performance.now() + 30000;
  while (performance.now() < limit) {
    if (await check()) return;
    await new Promise(done => setTimeout(done, 250));
  }
  throw new Error('Production server did not become ready');
};
const stop = async () => {
  if (!server) return;
  const child = server;
  server = undefined;
  if (child.exitCode !== null || child.signalCode !== null) return;
  const done = once(child, 'exit');
  const limit = setTimeout(() => child.kill('SIGKILL'), 3000);
  child.kill('SIGTERM');
  try { await done; } finally { clearTimeout(limit); }
};
const exited = spawn(process.execPath, ['-e', 'process.exit(0)']);
await once(exited, 'exit');
const missedExit = await Promise.race([
  once(exited, 'exit').then(() => false),
  new Promise<boolean>(done => setTimeout(() => done(true), 50))
]);
assert.equal(missedExit, true);
server = exited;
await stop();
results.cleanupOfExitedChild = true;
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]] as const) {
  process.once(signal, () => {
    writeFileSync(source, candidate);
    server?.kill('SIGTERM');
    fixture.stop(true);
    process.exit(code);
  });
}
try {
  for (phase of ['before', 'after']) {
    await writeFile(source, phase === 'before' ? original : candidate);
    requests = [];
    const probe = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
    const port = probe.port;
    probe.stop(true);
    const namespace = `qa-global-${phase}-${Date.now()}`;
    const base = `http://127.0.0.1:${port}`;
    let log = '';
    server = spawn(process.execPath, ['--preload', './tools/qa/calendar-transport.ts', 'src/server/index.ts'], {
      env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', PORT: String(port), DO_NOT_TRACK: '1', EVENTERNOTE_CACHE_NAMESPACE: namespace, QA_UPSTREAM: fixture.url.origin },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    server.stdout!.on('data', chunk => { log += chunk; });
    server.stderr!.on('data', chunk => { log += chunk; });
    await until(async () => { try { return (await fetch(base + '/health')).ok; } catch { return false; } });
    const data = await (await fetch(base + '/api/events/user/Example?includeArtists=0')).json();
    assert.equal(data.success, true);
    assert.equal(data.data.totalCount, 4);
    const savedKey = createHash('sha256').update('registered-events-v2:Example:all:all').digest('hex');
    const persisted = JSON.parse(await readFile(resolve('.cache', namespace, savedKey + '.json'), 'utf8'));
    assert.deepEqual(persisted.data.map((event: { href: string }) => event.href), data.data.events.map((event: { href: string }) => event.href));
    const unique = new Set(data.data.events.map((event: { href: string }) => event.href.match(/\/events\/(\d+)/)?.[1])).size;
    assert.equal(unique, phase === 'before' ? 3 : 4);
    const initialReads = [...requests];
    const cached = await (await fetch(base + '/api/events/user/Example?includeArtists=0')).json();
    assert.equal(cached.data.cached, true);
    assert.equal(requests.length, initialReads.length);
    if (phase === 'after') {
      const global = initialReads.filter(item => item.path.includes('?limit='));
      assert.equal(global.length, 2);
      assert.ok(global[1].at - global[0].at >= 950);
      const failed = await (await fetch(base + '/api/events/user/Incomplete?includeArtists=0')).json();
      assert.equal(failed.success, false);
      const key = createHash('sha256').update('registered-events-v2:Incomplete:all:all').digest('hex');
      assert.equal(existsSync(resolve('.cache', namespace, key + '.json')), false);
      assert.equal(requests.filter(item => item.path.includes('/Incomplete/') && item.path.includes('?limit=')).length, 3);
    }
    results.cases.push({ phase, initialReads, response: data, unique, cached: cached.data.cached, allReads: [...requests], serverLog: log, pass: true });
    await stop();
  }
} finally {
  await writeFile(source, candidate);
  fixture.stop(true);
  await stop();
  await writeFile(resolve(output, 'global-calendar-runtime.json'), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.cases.length, 2);
