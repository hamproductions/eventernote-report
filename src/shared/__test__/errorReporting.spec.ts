import { expect, it } from 'vitest';
import { isOwnError } from '../errorReporting';

const page = 'https://eventernote-report.ham-san.net';
const event = (value: string, ...filenames: string[]) => ({
  exception: { values: [{ type: 'Error', value, stacktrace: { frames: filenames.map(filename => ({ filename })) } }] }
}) as Parameters<typeof isOwnError>[0];

it.each([
  ['a script that an app browser adds to the page', event('Maximum call stack size exceeded', `${page}/eventernote-matome`)],
  ['the bridge of an app browser', event('Error invoking postMessage: Java object is gone', 'app:///iabjs.js')],
  ['an error without any content', event('', `${page}/eventernote-matome`)],
  ['a script of another site', event('Script error.', `${page}/assets/chunks/chunk-a.js`)]
])('ignores %s', (_, reported) => {
  expect(isOwnError(reported)).toBe(false);
});

it.each([
  ['our own code', event('x is undefined', `${page}/eventernote-matome`, `${page}/assets/chunks/chunk-a.js`)],
  ['the story', event('Cannot read properties of undefined', `${page}/recap-viewer.html`)],
  ['a rejected promise without a stack', event('Failed to fetch dynamically imported module')]
])('reports %s', (_, reported) => {
  expect(isOwnError(reported)).toBe(true);
});
