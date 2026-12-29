import assert from 'node:assert/strict';

const byName = (page, name) => page.getByRole('button', { name, exact: true });
const user = page => new URL(page.url()).searchParams.get('user');
const overview = async page => {
  await page.locator('#overview').waitFor();
  await page.getByText('3 events attended', { exact: true }).waitFor();
};
const see = async locator => {
  await locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await locator.page().evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
};

export async function dashboard({ page, goto, seen, shot, before }) {
  await goto('/?user=Visitor&lang=en');
  await overview(page);
  await page.getByText('Current Weekly', { exact: true }).first().waitFor();
  const stats = page.locator('#overview');
  seen.stats = (await stats.innerText()).split('\n').filter(Boolean);
  await see(page.getByText('Current Weekly', { exact: true }).first());
  await shot(page, 'streaks');
  await see(page.locator('#artists'));
  const title = page.getByText('Favorite artists attendance', { exact: true });
  await title.waitFor();
  await page.getByText(/3\/[23] artist appearances/).first().waitFor();
  await see(title);
  seen.artists = (await page.locator('#artists').innerText()).slice(0, 500);
  await shot(page, 'attendance');
  assert.match(seen.artists, before ? /3\/2 artist appearances/ : /3\/3 artist appearances/);
  assert.match(seen.artists, before ? /150%/ : /100%/);
  assert.match(seen.artists, before ? /-1 missed/ : /0 missed/);
  const details = seen.stats.join(' ');
  assert.match(details, before ? /Max Venues \/ Day 2/ : /Max Venues \/ Day 1/);
  assert.equal((details.match(/Since Jan 1 or earlier/g) || []).length, before ? 0 : 2);
}

export async function history({ page, goto, seen, shot, before }) {
  await page.evaluate(() => localStorage.setItem('eventernote-user-id', 'Visitor'));
  await goto('/?lang=en');
  await overview(page);
  seen.initial = page.url();
  await byName(page, 'Upcoming').click();
  await page.getByRole('heading', { name: 'Upcoming', exact: true }).waitFor();
  seen.upcoming = page.url();
  await page.goBack();
  await page.locator('#overview, form input').first().waitFor();
  seen.back = page.url();
  seen.returned = await page.locator('#overview').isVisible();
  await shot(page, 'back');
  assert.equal(seen.returned, !before);
  if (before) return;
  assert.equal(user(page), 'Visitor');
  await page.goForward();
  await page.getByRole('heading', { name: 'Upcoming', exact: true }).waitFor();
  await page.goBack();
  await overview(page);
  await page.getByRole('button', { name: /^Switch user, current:/ }).click();
  const input = page.getByLabel('Another user ID or profile URL');
  await input.fill('Friend');
  await input.press('Enter');
  await page.waitForURL(/user=Friend/);
  await overview(page);
  await page.goBack();
  await page.waitForURL(/user=Visitor/);
  await overview(page);
  seen.friendBack = page.url();
  await page.goForward();
  await page.waitForURL(/user=Friend/);
  await overview(page);
  seen.friendForward = page.url();
}

export async function schedule({ page, name, goto, seen, item, shot, before }) {
  const endpoint = page.waitForResponse(r => r.url().includes('/schedule?month='));
  await goto('/?user=Visitor&view=upcoming&lang=en');
  const response = await endpoint;
  seen.month = new URL(response.url()).searchParams.get('month');
  seen.status = response.status();
  seen.body = await response.json();
  const old = before && name !== 'tokyo';
  if (old) await page.getByText(/Could not load this schedule/).waitFor();
  else await page.getByText(/January show/).waitFor();
  await shot(page, 'schedule-' + name);
  assert.equal(seen.month, old ? '2026-12' : '2027-01');
  assert.equal(seen.status, old ? 400 : 200);
  if (old) return;
  assert.equal(await page.getByLabel('Schedule month').getAttribute('max'), '2028-01');
  assert.equal(await byName(page, 'Previous month').isDisabled(), true);
  await byName(page, 'Next month').click();
  await page.getByText('Event 105', { exact: true }).waitFor();
  await byName(page, 'Today').click();
  await page.getByText(/January show/).waitFor();
  seen.scheduleRequests = item.requests.filter(p => p.includes('schedule?month='));
}

export async function storage({ page, goto, seen, name, storage, shot, before }) {
  seen.failure = await page.evaluate(kind => {
    try {
      if (kind === 'blocked') {
        localStorage.setItem('write-test', '1');
        return localStorage.getItem('write-test') === '1' ? 'available' : 'blocked';
      }
      if (kind === 'quota-theme') localStorage.setItem('color-mode', '"light"');
      let cap = 0;
      for (let size = 16 * 1024 * 1024; size; size >>= 1) {
        try {
          localStorage.setItem('filler', 'x'.repeat(cap + size));
          cap += size;
        } catch (error) {
          if (error.name !== 'QuotaExceededError') throw error;
        }
      }
      localStorage.setItem('eventernote-user-id', 'Visitor');
      return 'available';
    } catch (error) { return error.name; }
  }, storage);
  assert.notEqual(seen.failure, 'available');
  if (storage !== 'blocked') assert.equal(seen.failure, 'QuotaExceededError');
  await goto('/?user=Visitor&lang=en');
  await page.waitForFunction(() => document.querySelector('#overview') || !document.body.innerText.trim());
  seen.screen = (await page.locator('body').innerText()).slice(0, 320);
  await shot(page, name);
  if (before) {
    assert.equal(seen.screen.trim(), '');
    return;
  }
  await overview(page);
  await byName(page, 'Upcoming').click();
  await page.getByText(/January show/).waitFor();
  await page.goBack();
  await overview(page);
}

export async function twoTabs({ page, context, origin, goto, now, seen, shot, before }) {
  await goto('/?user=Visitor&lang=en');
  await overview(page);
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date(now));
  await other.goto(origin + '/?user=Friend&lang=en');
  await overview(other);
  await byName(other, 'Switch to dark mode').click();
  await page.locator('html.dark').waitFor();
  seen.theme = await page.evaluate(() => localStorage.getItem('color-mode'));
  await other.evaluate(() => localStorage.removeItem('color-mode'));
  await page.waitForFunction(() => localStorage.getItem('color-mode') !== '"dark"');
  seen.ids = [user(page), user(other)];
  assert.deepEqual(seen.ids, ['Visitor', 'Friend']);
  await shot(page, 'tabs');
  if (!before) await page.locator('html.light').waitFor();
  await other.close();
}
