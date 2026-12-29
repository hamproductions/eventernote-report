import { describe, expect, it } from 'vitest';
import { countArtistEvents } from '../artistTotals';

const artists = [{ name: 'Liella!', eventDates: ['2025-12-30', '2026-11-01', '2026-12-20', '2026-12-31'] }];
const count = (attended: number) =>
  countArtistEvents(artists, new Map([['Liella!', attended]]), '2026-01-01', '2026-12-29').get('Liella!');

describe('events of a favourite artist', () => {
  it('counts what is listed in the range', () => {
    expect(count(1)).toBe(2);
    expect(countArtistEvents(artists, undefined, undefined, '2026-12-29').get('Liella!')).toBe(3);
  });

  it('is never lower than what the visitor went to', () => {
    expect(count(3)).toBe(3);
  });

  it('says nothing about artists whose list was not read', () => {
    expect(countArtistEvents([{ name: 'New', eventDates: [] }], new Map([['New', 1]]), undefined, '2026-12-29').size).toBe(0);
  });
});
