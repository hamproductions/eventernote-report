import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FakeEventernote, type FakeEvent } from '../../src/server/crawlers/__test__/fakeEventernote';

const today = '2026-12-31T16:15:00.000Z';
const event = (id: number, date: string, venue = 'Hall', artists = [7]): FakeEvent => ({ id, date, venue, artists });
const events = [
  event(101, '2027-01-01'), event(102, '2027-01-01', '!_会場未定'), event(103, '2027-01-01'),
  event(104, '2027-01-11'), event(105, '2027-02-01'),
  event(201, '2026-01-03'), event(202, '2026-05-20', 'Theatre'), event(203, '2026-09-27', 'Theatre'),
  event(204, '2026-12-26'), event(205, '2026-12-26', 'Theatre'), event(206, '2026-12-27'),
  event(207, '2026-12-28'), event(208, '2026-12-31', 'Hall', []), event(301, '2025-12-27')
];
const cities = [event(401, '2026-03-04', 'North'), event(402, '2026-03-05', 'South'), event(403, '2026-03-06', 'East')];
const places = new Map([
  ['Hall', '東京都大田区羽田空港1'], ['Theatre', '大阪府大阪市中央区1'],
  ['North', '愛知県蒲郡市栄町3'], ['South', '愛知県蒲郡市港町2'], ['East', '愛知県名古屋市中区1']
]);
const rows = [...events, ...cities];
const requests: string[] = [];
const read = (url: URL) => {
  const venue = url.pathname.match(/^\/places\/(\d+)$/);
  if (venue) {
    const [name, address] = [...places][Number(venue[1]) - 1];
    return '<div class="gb_place_detail_title"><h2>' + name + '</h2></div>' +
      '<div class="gb_place_detail_table"><table><tr><td>所在地</td><td>' + address + '</td></tr></table></div>';
  }
  const user = url.pathname.match(/^\/users\/([^/]+)/)?.[1];
  const source = user === 'Cities' ? cities : user === 'Empty' ? [] : user ? events : rows;
  const selected = url.pathname.startsWith('/actors/') ? source.filter(e => e.id !== 103) : source;
  const site = new FakeEventernote(selected, new Set(), new Set(), user ?? 'Guest');
  if (!url.search && url.pathname.endsWith('/events')) url.searchParams.set('limit', '30');
  let html = site.read(url.href).replace('</body></html>', '');
  if (html.includes('<html>')) html += '</body></html>';
  for (const [i, name] of [...places.keys()].entries()) {
    html = html.replaceAll('href="/places/1">' + name + '<', 'href="/places/' + (i + 1) + '">' + name + '<');
  }
  return html.replaceAll('Event 104', 'January show · 一月公演 · มกราคม')
    .replaceAll('Event 202', '夕方の公演 · รอบเย็น').replaceAll('>Demo<', '>' + user + '<');
};
const fixture = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    requests.push(url.pathname + url.search);
    return new Response(read(url), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
});

const output = resolve('qa-results');
await mkdir(output, { recursive: true });
let failed = false;
async function verify(version: string, cwd: string) {
  requests.length = 0;
  const portCheck = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
  const port = portCheck.port;
  portCheck.stop(true);
  const origin = 'http://127.0.0.1:' + port;
  const server = Bun.spawn([process.execPath, '--preload', resolve('tools/qa/report-transport.ts'), 'src/server/index.ts'], {
    cwd, stdout: 'pipe', stderr: 'pipe',
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production', TZ: 'Asia/Tokyo', DO_NOT_TRACK: '1',
      PORT: String(port), QA_NOW: today,
      QA_FIXTURE_ORIGIN: 'http://127.0.0.1:' + fixture.port,
      EVENTERNOTE_CACHE_NAMESPACE: 'report-' + crypto.randomUUID()
    }
  });
  const logs = Promise.all([new Response(server.stdout).text(), new Response(server.stderr).text()]);
  try {
    const deadline = Date.now() + 20000;
    while (true) {
      assert.equal(server.exitCode, null, 'Server exited before readiness');
      if (await fetch(origin + '/health').then(response => response.ok).catch(() => false)) break;
      assert.ok(Date.now() < deadline, 'Server did not become ready');
      await Bun.sleep(100);
    }
    const browser = Bun.spawn(['node', 'tools/qa/report-browser.mjs', version, origin, today], {
      stdout: 'inherit', stderr: 'inherit'
    });
    if (await browser.exited !== 0) failed = true;
  } finally {
    if (server.exitCode === null) {
      server.kill('SIGTERM');
      const deadline = setTimeout(() => server.kill('SIGKILL'), 3000);
      try { await server.exited; } finally { clearTimeout(deadline); }
    }
    await writeFile(resolve(output, version + '-server.json'), JSON.stringify({ requests, logs: await logs }, null, 2));
  }
}

try {
  await verify('before', resolve('.qa/deployed'));
  await verify('after', process.cwd());
} finally {
  fixture.stop(true);
}
assert.ok(!failed, 'Browser verification did not pass');
