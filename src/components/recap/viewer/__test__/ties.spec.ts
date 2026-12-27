import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync(new URL('../selected/ties.js', import.meta.url), 'utf8');
const tiedGroups = (id: string, facts: object): unknown[] =>
  new Function('current', 'FACTS', `${source.slice(0, source.indexOf('const tiedHeading'))}; return tiedGroups();`)(() => ({ id }), facts);

it.each(['lineup', 'venue', 'month', 'artist'])('shows the %s page of an account too small for that record', id => {
  expect(tiedGroups(id, { ties: { [id]: [] }, artistRanking: [] })).toEqual([]);
});
