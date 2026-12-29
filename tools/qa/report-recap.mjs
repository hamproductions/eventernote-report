import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const input = page => page.locator('#recap-user');
const submit = page => page.locator('form button[type="submit"]').click();
const params = page => new URL(page.url()).searchParams;
async function openForm(page, goto, query, expected = 'Visitor') {
  await goto('/eventernote-matome?' + query);
  await page.waitForFunction(id => document.querySelector('#recap-user')?.value === id, expected);
  assert.equal(await page.getByRole('radio').count(), 12);
}
async function viewer(page, places = 2) {
  await page.locator('iframe.recap-viewer').waitFor({ timeout: 20000 });
  const frame = await (await page.locator('iframe.recap-viewer').elementHandle()).contentFrame();
  await frame.waitForFunction(count => window.snapshot?.().ready && window.received?.attendance === 'ready' && window.received?.places >= count, places, { timeout: 15000 });
  await frame.evaluate(() => document.fonts.ready);
  return frame;
}

export async function story({ page, goto, name, locale, seen, shot, output }) {
  await openForm(page, goto, 'user=Visitor&lang=' + locale);
  seen.frames = { form: await shot(page, name + '-form') };
  await submit(page);
  const frame = await viewer(page);
  assert.equal(await frame.locator('#landing-user').textContent(), 'Visitor');
  assert.equal(await frame.locator('#mute').getAttribute('aria-pressed'), 'false');
  await frame.locator('#start').click();
  await frame.waitForFunction(() => window.snapshot().running && window.snapshot().elapsed > 0.35);
  seen.playback = await frame.evaluate(() => window.snapshot());
  await frame.locator('#resume').click();
  await frame.waitForFunction(() => window.snapshot().paused);
  await frame.locator('#next').press('ArrowRight');
  assert.equal(await frame.evaluate(() => window.snapshot().index), 1);
  await frame.locator('#prev').press('ArrowLeft');
  assert.equal(await frame.evaluate(() => window.snapshot().index), 0);
  seen.pages = await frame.evaluate(() => window.pages.map(p => p.id));
  for (const id of seen.pages) {
    const snap = await frame.evaluate(id => window.seekPage(id), id);
    assert.equal(snap.page, id);
    assert.equal(snap.locale, locale);
    const art = await frame.locator('#stage').evaluate(svg => ({
      text: svg.getAttribute('aria-label'), geometry: svg.getAttribute('viewBox'),
      shapes: svg.querySelectorAll('path,text,rect').length
    }));
    assert.ok(art.shapes > 0 && !/NaN|Infinity/.test(art.geometry));
    seen.frames[id] = { ...art, sha256: await shot(page, name + '-' + id) };
  }
  assert.equal(seen.pages.at(-1), 'keep');
  const download = page.waitForEvent('download', { timeout: 15000 });
  await frame.locator('#save').click();
  const ticket = resolve(output, name + '-ticket.png');
  await (await download).saveAs(ticket);
  const bytes = await readFile(ticket);
  seen.ticket = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  assert.deepEqual(seen.ticket, [1080, 1350]);
}

export async function cities({ page, goto, seen, shot, before }) {
  await openForm(page, goto, 'user=Cities&lang=en', 'Cities');
  await submit(page);
  const frame = await viewer(page, 3);
  await frame.evaluate(() => window.seekPage('places'));
  seen.locations = await frame.locator('#stage').getAttribute('aria-label');
  await shot(page, 'locations');
  assert.match(seen.locations, before ? /3 cities\/towns/ : /2 cities\/towns/);
}

export async function exclusions({ page, goto, seen, shot, before, storage, name }) {
  if (before && storage === 'blocked') {
    await goto('/eventernote-matome?user=Visitor&lang=en&excluded=201');
    await page.waitForFunction(() => !document.body.innerText.trim());
    await shot(page, name);
    return;
  }
  if (storage !== 'blocked') {
    await page.evaluate(() => localStorage.setItem('recap-excluded:2026:Visitor', JSON.stringify(['202'])));
  }
  await openForm(page, goto, 'user=Visitor&lang=en&theme=emerald&favorites=only&excluded=201');
  assert.equal(await page.getByRole('checkbox').isChecked(), true);
  await submit(page);
  const frame = await viewer(page);
  seen.received = await frame.evaluate(() => window.received);
  assert.deepEqual(seen.received.ids.slice().sort(), ['202', '203', '204', '205', '206', '207']);
  assert.equal(seen.received.theme, 'emerald');
  assert.equal(seen.received.favorites, true);
  assert.equal(new URL(seen.received.url).searchParams.get('excluded'), '201');
  await frame.evaluate(() => window.seekPage('intro'));
  await frame.locator('#about').click();
  await shot(page, name);
  await frame.getByRole('button', { name: /Restore 1 excluded/ }).click();
  await page.waitForURL(url => !url.searchParams.has('excluded'));
  await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow?.received?.ids?.includes('201'));
  const restored = await viewer(page);
  seen.restored = await restored.evaluate(() => window.received.ids);
  assert.equal(seen.restored.length, 7);
}

export async function restart({ page, goto, seen, shot, before }) {
  await page.evaluate(() => {
    localStorage.setItem('eventernote-user-id', 'Visitor');
    localStorage.setItem('recap-excluded:2026:Visitor', '["201"]');
  });
  await openForm(page, goto, 'lang=en&theme=teal&favorites=only#saved');
  seen.initial = page.url();
  if (!before) assert.equal(params(page).get('user'), 'Visitor');
  assert.equal(new URL(page.url()).hash, '#saved');
  await submit(page);
  const frame = await viewer(page);
  seen.first = await frame.evaluate(() => window.received);
  assert.equal(seen.first.ids.includes('201'), false);
  await frame.evaluate(() => window.seekPage('intro'));
  await frame.locator('#replay').click();
  await input(page).waitFor();
  assert.equal(await input(page).inputValue(), 'Visitor');
  assert.equal(await page.getByRole('checkbox').isChecked(), true);
  await shot(page, 'start-over');
  await input(page).fill('Friend');
  await submit(page);
  const friend = await viewer(page);
  seen.friend = await friend.evaluate(() => window.received);
  assert.equal(seen.friend.handle, 'Friend');
  assert.equal(seen.friend.ids.includes('201'), true);
  assert.equal(params(page).has('excluded'), false);
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow?.received?.handle === 'Visitor');
  const original = await viewer(page);
  seen.back = await original.evaluate(() => window.received);
  assert.equal(seen.back.ids.includes('201'), false);
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow?.received?.handle === 'Friend');
}
