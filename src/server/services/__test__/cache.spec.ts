import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';

const folder = mkdtempSync(join(tmpdir(), 'eventernote-cache-'));
vi.stubEnv('EVENTERNOTE_CACHE_DIR', folder);
const { cache } = await import('../cache');

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

it('keeps its own copy, so that a stored list does not hold the page it was read from', () => {
  const list = { events: [{ name: 'Event', parsedDate: new Date('2026-01-01T00:00:00Z') }] };
  cache.set('list', list, 60);
  const stored = cache.get<typeof list>('list');
  expect(stored).toEqual(list);
  expect(stored).not.toBe(list);
  expect(stored!.events[0].name).toBe('Event');
  expect(stored!.events[0].parsedDate).toBeInstanceOf(Date);
});
