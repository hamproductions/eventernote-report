import { describe, expect, it } from 'vitest';
import { getTodayJstIso } from '../../../shared/utils/dateUtils';
import { scheduleMonthRange } from '../schedules';

const askedAt = (time: string) => {
  const now = new Date(time);
  return scheduleMonthRange(getTodayJstIso(now).slice(0, 7), now);
};

describe('months of the schedule', () => {
  it.each([
    ['Tokyo just after midnight', '2027-01-01T00:30:00+09:00', '2027-01-01', '2027-01-31'],
    ['Los Angeles on the last evening of the year', '2026-12-31T17:00:00-08:00', '2027-01-01', '2027-01-31'],
    ['Bangkok an hour before midnight', '2026-12-31T23:00:00+07:00', '2027-01-01', '2027-01-31'],
    ['Tokyo on the last evening', '2026-12-31T23:59:00+09:00', '2026-12-01', '2026-12-31']
  ])('opens on the month it is in Japan: %s', (_label, time, startDate, endDate) => {
    expect(askedAt(time)).toEqual({ startDate, endDate });
  });

  it('still answers a page that was opened before the turn of the month', () => {
    expect(scheduleMonthRange('2026-12', new Date('2027-01-01T00:30:00+09:00')).startDate).toBe('2026-12-01');
  });

  it('refuses months further back and more than a year ahead', () => {
    const now = new Date('2027-01-01T00:30:00+09:00');
    expect(() => scheduleMonthRange('2026-11', now)).toThrow('next 12 months');
    expect(() => scheduleMonthRange('2028-02', now)).toThrow('next 12 months');
    expect(scheduleMonthRange('2028-01', now).endDate).toBe('2028-01-31');
  });
});
