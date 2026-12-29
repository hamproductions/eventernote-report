import { parseHTML } from 'linkedom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const refuse = (name: string) => () => {
  throw new DOMException('no', name);
};
const storage = (entries: Record<string, string> = {}) => ({
  getItem: (key: string) => entries[key] ?? null,
  setItem: (key: string, value: string) => { entries[key] = String(value); },
  removeItem: (key: string) => { delete entries[key]; }
});

let shown: unknown;
let choose: (value: string) => void;

beforeEach(() => {
  const page = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>');
  vi.stubGlobal('window', page.window);
  vi.stubGlobal('document', page.document);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(() => vi.unstubAllGlobals());

async function open(initial?: string) {
  const { act, createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useLocalStorage } = await import('../useLocalStorage');
  const Page = () => {
    const [value, setValue] = useLocalStorage<string>('color-mode', initial);
    shown = value;
    choose = setValue;
    return null;
  };
  const root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(createElement(Page)));
  return { act, close: () => act(async () => root.unmount()) };
}

const fromAnotherTab = (key: string | null) => {
  const event = new window.Event('storage');
  Object.assign(event, { key });
  window.dispatchEvent(event);
};

it.each([
  ['full', { ...storage(), setItem: refuse('QuotaExceededError') }],
  ['switched off', { getItem: refuse('SecurityError'), setItem: refuse('SecurityError'), removeItem: refuse('SecurityError') }]
])('opens the page and keeps a choice until it is closed when storage is %s', async (_label, broken) => {
  vi.stubGlobal('localStorage', broken);
  const { act, close } = await open('light');
  expect(shown).toBe('light');
  await act(async () => choose('dark'));
  expect(shown).toBe('dark');
  await close();
});

it('writes nothing while nothing is chosen', async () => {
  const entries: Record<string, string> = {};
  vi.stubGlobal('localStorage', storage(entries));
  const { close } = await open();
  expect(entries).toEqual({});
  await close();
});

it.each([['removed', 'color-mode'], ['cleared with everything else', null]])('follows a value that another tab %s', async (_label, key) => {
  const entries: Record<string, string> = { 'color-mode': '"dark"' };
  vi.stubGlobal('localStorage', storage(entries));
  const { act, close } = await open('light');
  expect(shown).toBe('dark');
  delete entries['color-mode'];
  await act(async () => fromAnotherTab(key));
  expect(shown).toBe('light');
  entries['color-mode'] = '"dark"';
  await act(async () => fromAnotherTab('color-mode'));
  expect(shown).toBe('dark');
  await close();
});
