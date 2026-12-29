import { describe, expect, it } from 'vitest';
import type { EnhancedEvent } from '../../../shared/types/event';
import { calculateMultiEventDayStats } from '../calculations';

const dayWith = (...places: string[]) =>
  calculateMultiEventDayStats(places.map(place => ({ date: '2026-12-27', place }) as EnhancedEvent));

describe('days with several events', () => {
  it('does not count an unknown place as a second venue', () => {
    expect(dayWith('Zepp Haneda', '!_会場未定')).toMatchObject({
      daysWithMultipleEvents: 1, maxEventsInDay: 2, daysWithMultipleVenues: 0, maxVenuesInDay: 1
    });
    expect(dayWith('', '!_会場未定').maxVenuesInDay).toBe(0);
  });

  it('counts two halls as two venues', () => {
    expect(dayWith('Zepp Haneda', 'Zepp DiverCity')).toMatchObject({ daysWithMultipleVenues: 1, maxVenuesInDay: 2 });
  });
});
