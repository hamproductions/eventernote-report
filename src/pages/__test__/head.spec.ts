import { expect, it, vi } from 'vitest';
import { colorModeScript } from '../+Head';

const refuse = () => { throw new DOMException('no', 'SecurityError'); };
function open(localStorage: Partial<Storage>, prefersDark: boolean) {
  const add = vi.fn();
  new Function('localStorage', 'window', 'document', colorModeScript)(localStorage, { matchMedia: () => ({ matches: prefersDark }) }, { documentElement: { classList: { add } } });
  return add.mock.calls.flat();
}

it('draws the page in its colours before anything else, with or without storage', () => {
  const setItem = vi.fn();
  expect(open({ getItem: () => '"dark"', setItem }, false)).toEqual(['dark']);
  expect(open({ getItem: () => '"light"', setItem }, true)).toEqual(['light']);
  expect(setItem).not.toHaveBeenCalled();
  expect(open({ getItem: () => null, setItem }, true)).toEqual(['dark']);
  expect(setItem).toHaveBeenCalledWith('color-mode', '"dark"');
  expect(open({ getItem: () => null, setItem: refuse }, true)).toEqual(['dark']);
  expect(open({ getItem: refuse, setItem: refuse }, true)).toEqual(['dark']);
  expect(open({ getItem: refuse, setItem: refuse }, false)).toEqual(['light']);
});
