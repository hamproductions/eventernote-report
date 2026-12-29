import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dashboard, history, schedule, storage, twoTabs } from './report-dashboard.mjs';
import { story, cities, exclusions, restart } from './report-recap.mjs';

const pw = await import(process.env.PLAYWRIGHT_MODULE);
const [version, origin, now] = process.argv.slice(2);
const before = version === 'before';
const output = resolve('qa-results', version);
await mkdir(output, { recursive: true });
const cases = [];
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  const bytes = await page.screenshot({ path: resolve(output, name + '.png'), caret: 'hide', timeout: 12000 });
  return createHash('sha256').update(bytes).digest('hex');
};
const phone = { width: 390, height: 844 };
const pad = { width: 1024, height: 768 };
const desktop = { width: 1440, height: 900 };

async function run(browser, name, fn, options = {}) {
  const context = await browser.newContext({
    viewport: options.size ?? phone, serviceWorkers: 'block', colorScheme: 'light',
    timezoneId: options.zone ?? 'America/Los_Angeles', locale: 'en-US',
    hasTouch: options.size !== desktop, isMobile: options.engine !== 'firefox' && options.size !== desktop,
    deviceScaleFactor: 1, acceptDownloads: true
  });
  const item = { name, version: browser.version(), errors: [], requests: [], blocked: [], writes: [], responses: [], observations: {} };
  cases.push(item);
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const read = ['GET', 'HEAD', 'OPTIONS'].includes(request.method());
    if (!read) item.writes.push([request.method(), url.origin, url.pathname]);
    if (url.origin !== origin || !read || url.pathname.startsWith('/recap/audio/')) {
      item.blocked.push(url.origin + url.pathname);
      return route.abort();
    }
    if (url.pathname.startsWith('/api/')) item.requests.push(url.pathname + url.search);
    return route.continue();
  });
  context.on('response', response => {
    const url = new URL(response.url());
    if (url.origin === origin && response.status() >= 400) item.responses.push([response.status(), url.pathname + url.search]);
  });
  context.on('weberror', error => item.errors.push(String(error.error()) + '\n' + error.error().stack));
  await context.addInitScript(() => {
    if (window.parent === window) return;
    const seen = window.received = {};
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      const data = event.data;
      if (data.type === 'recap:init') {
        seen.ids = data.log.events.map(e => e.id);
        seen.handle = data.log.handle;
        seen.theme = data.theme;
        seen.favorites = data.log.favoritesOnly;
      }
      if (data.type === 'recap:context') seen.url = data.shareUrl;
      if (data.type === 'recap:attendance') seen.attendance = data.attendance.status;
      if (data.type === 'recap:places') seen.places = Object.keys(data.places).length;
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(now));
  const goto = async path => {
    const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
  };
  try {
    await goto('/health');
    if (!options.storage) await page.evaluate(() => localStorage.setItem('recap-muted', 'true'));
    await fn({ page, context, name, item, seen: item.observations, goto, origin, now, before, output, shot, ...options });
    assert.deepEqual(item.writes, []);
    if (!before) {
      assert.deepEqual(item.errors, []);
      assert.deepEqual(item.responses, []);
    }
    item.pass = true;
  } catch (error) {
    item.error = error.stack || String(error);
    item.text = await page.locator('body').innerText({ timeout: 2000 }).catch(() => '');
    await shot(page, name + '-failed').catch(() => {});
  } finally {
    item.url = page.url();
    console.log(version, name, item.pass ? 'PASS' : item.error?.slice(0, 320), item.errors[0]?.slice(0, 180));
    await context.close();
    await writeFile(resolve(output, 'results.json'), JSON.stringify(cases, null, 2));
  }
}

const safari = await pw.webkit.launch({ headless: true });
try {
  await run(safari, 'dashboard', dashboard);
  await run(safari, 'remembered', history);
  await run(safari, 'la', schedule, { size: { width: 844, height: 390 } });
  await run(safari, 'bangkok', schedule, { size: pad, zone: 'Asia/Bangkok' });
  await run(safari, 'tokyo', schedule, { size: desktop, zone: 'Asia/Tokyo' });
  await run(safari, 'quota', storage, { storage: 'quota' });
  await run(safari, 'quota-theme', storage, { storage: 'quota-theme' });
  await run(safari, 'two-tabs', twoTabs, { size: desktop });
  await run(safari, 'matome-ja', story, { locale: 'ja' });
  await run(safari, 'matome-en', story, { locale: 'en', size: pad });
  await run(safari, 'cities', cities);
  await run(safari, 'excluded', exclusions);
  await run(safari, 'restart', restart);
} finally {
  await safari.close();
}

const firefox = await pw.firefox.launch({ headless: true, firefoxUserPrefs: { 'dom.storage.enabled': false, 'media.volume_scale': '0.0' } });
try {
  const blocked = { storage: 'blocked', engine: 'firefox' };
  await run(firefox, 'blocked', storage, blocked);
  await run(firefox, 'blocked-recap', exclusions, blocked);
} finally {
  await firefox.close();
}
assert.ok(cases.every(item => item.pass), version + ' has unverified browser cases');
