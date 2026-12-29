import { afterEach, expect, it, vi } from 'vitest';
import { readExcludedIds } from '../excludedIds';

afterEach(() => vi.unstubAllGlobals());
const refuse = () => { throw new DOMException('no', 'SecurityError'); };

it('reads the events a shared link leaves out without any storage', () => {
  vi.stubGlobal('localStorage', { getItem: refuse });
  expect(readExcludedIds('ham', 2026, '?user=ham&excluded=12,x,34')).toEqual(['12', '34']);
  expect(readExcludedIds('ham', 2026, '')).toEqual([]);
});

it('reads what was left out on this device, unless the link is about the same person', () => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'recap-excluded:2026:ham' ? '["5",6,"7"]' : '{' });
  expect(readExcludedIds('ham', 2026, '?user=other&excluded=12')).toEqual(['5', '7']);
  expect(readExcludedIds('ham', 2026, '?user=ham&excluded=')).toEqual([]);
  expect(readExcludedIds('other', 2026, '')).toEqual([]);
});
