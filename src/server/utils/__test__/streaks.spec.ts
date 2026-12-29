import { describe, expect, it } from 'vitest';
import type { EnhancedEvent } from '../../../shared/types/event';
import { calculateStreaks } from '../calculations';

const on = (...days: string[]) => days.map(day => ({ date: `${day} (土)` }) as EnhancedEvent);

describe('streaks', () => {
  it('keeps the calendar days of the longest run', () => {
    const { daily } = calculateStreaks(
      on('2026-04-13', '2026-04-11', '2026-04-12', '2026-04-12', '2026-04-20'), '2026-12-26'
    );
    expect(daily).toMatchObject({
      longestStreak: 3, longestStreakStartDate: '2026-04-11', longestStreakEndDate: '2026-04-13',
      currentStreak: 0, isActive: false
    });
  });

  it('counts a run that ended yesterday as current, and not one that ended earlier', () => {
    const events = on('2026-12-24', '2026-12-25');
    expect(calculateStreaks(events, '2026-12-26').daily).toMatchObject({
      currentStreak: 2, currentStreakStartDate: '2026-12-24', isActive: true
    });
    expect(calculateStreaks(events, '2026-12-27').daily.currentStreak).toBe(0);
  });

  it('carries weekly runs over New Year of a 53-week year', () => {
    const { weekly } = calculateStreaks(on(
      '2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26',
      '2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23'
    ), '2027-01-25');
    expect(weekly).toMatchObject({
      currentStreak: 8, longestStreak: 8, longestStreakStartDate: '2026-12-05', longestStreakEndDate: '2027-01-23'
    });
  });

  it('starts weeks on Monday', () => {
    expect(calculateStreaks(on('2026-12-20', '2026-12-21'), '2026-12-26').weekly.longestStreak).toBe(2);
    expect(calculateStreaks(on('2026-12-21', '2026-12-27'), '2026-12-27').weekly.longestStreak).toBe(1);
  });

  it('has no dates without events', () => {
    expect(calculateStreaks([]).daily).toMatchObject({ longestStreak: 0, longestStreakStartDate: null });
  });

  it.each([
    ['the first day of the range', '2027-01-01', '2027-01-01', { daily: true, weekly: true }],
    ['the day after it', '2027-01-02', '2027-01-01', { daily: false, weekly: true }],
    ['the second week of the range', '2027-01-08', '2027-01-01', { daily: false, weekly: true }],
    ['a week far into the range', '2027-01-30', '2027-01-01', { daily: false, weekly: false }],
    ['a range that begins on a Monday', '2027-01-12', '2027-01-04', { daily: false, weekly: false }]
  ])('says when a run may have begun before the range: %s', (_label, day, start, expected) => {
    const { daily, weekly } = calculateStreaks(on(day), day, start);
    expect({ daily: daily.mayStartEarlier, weekly: weekly.mayStartEarlier }).toEqual(expected);
  });

  it('knows the beginning when all events are loaded', () => {
    const { daily, weekly } = calculateStreaks(on('2027-01-01'), '2027-01-02');
    expect([daily.mayStartEarlier, weekly.mayStartEarlier]).toEqual([false, false]);
  });
});
