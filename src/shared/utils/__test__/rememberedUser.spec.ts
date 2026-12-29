import { afterEach, describe, expect, it, vi } from 'vitest';
import { readRememberedUser, rememberUserId } from '../rememberedUser';

const refuse = (name: string) => () => {
  throw new DOMException('no', name);
};
const storage = (entries: Record<string, string> = {}) => ({
  getItem: (key: string) => entries[key] ?? null,
  setItem: (key: string, value: string) => { entries[key] = value; },
  removeItem: (key: string) => { delete entries[key]; }
});

afterEach(() => vi.unstubAllGlobals());

describe('the user the page remembers', () => {
  it('comes back on the next visit until it is changed', () => {
    vi.stubGlobal('localStorage', storage());
    rememberUserId('ham');
    expect(readRememberedUser()).toBe('ham');
    rememberUserId(null);
    expect(readRememberedUser()).toBeNull();
  });

  it('is nobody when something else is stored', () => {
    vi.stubGlobal('localStorage', storage({ 'eventernote-user-id': '../x' }));
    expect(readRememberedUser()).toBeNull();
  });

  it.each([
    ['blocked', { getItem: refuse('SecurityError'), setItem: refuse('SecurityError'), removeItem: refuse('SecurityError') }],
    ['full', { ...storage(), setItem: refuse('QuotaExceededError') }]
  ])('does not break the page when the storage is %s', (_label, broken) => {
    vi.stubGlobal('localStorage', broken);
    expect(readRememberedUser()).toBeNull();
    expect(() => rememberUserId('ham')).not.toThrow();
    expect(() => rememberUserId(null)).not.toThrow();
  });
});
