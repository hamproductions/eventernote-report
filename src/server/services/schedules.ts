import { fetchRegisteredList, registeredLoadedAt } from '../crawlers/registeredEvents';
import { cache } from './cache';
import type { ScheduleSnapshot } from '../../shared/types/schedule';
import { getTodayJstIso } from '../../shared/utils/dateUtils';

const pending = new Map<string, Promise<ScheduleSnapshot>>();

export function scheduleMonthRange(month: string, now = new Date()) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Choose a valid calendar month');
  const [year, number] = month.split('-').map(Number);
  const [thisYear, thisMonth] = getTodayJstIso(now).split('-').map(Number);
  const offset = (year - thisYear) * 12 + number - thisMonth;
  // A page that was opened before the turn of the month still asks for the one before.
  if (offset < -1 || offset > 12) throw new Error('Choose this month or one of the next 12 months');
  return {
    startDate: `${month}-01`,
    endDate: `${month}-${new Date(year, number, 0).getDate()}`
  };
}

export async function fetchSchedule(userId: string, month: string): Promise<ScheduleSnapshot> {
  const range = scheduleMonthRange(month);
  const key = `schedule-v3:${userId.toLowerCase()}:${month}`;
  const cached = cache.get<ScheduleSnapshot>(key);
  if (cached) return cached;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = (async () => {
    const { events: registrations, missing } = await fetchRegisteredList(userId, range.startDate, range.endDate);
    const loadedAt = new Date(registeredLoadedAt(userId, range.startDate, range.endDate) ?? Date.now());
    const expiresAt = loadedAt.getTime() + (missing ? 2 : 60) * 60 * 1000;
    const snapshot: ScheduleSnapshot = {
      userId,
      month,
      missing,
      events: registrations.map(({ name, href, date, place }) => ({ name, href, date, place })),
      loadedAt: loadedAt.toISOString(),
      expiresAt: new Date(expiresAt).toISOString()
    };
    cache.set(key, snapshot, Math.max(0, (expiresAt - Date.now()) / 1000));
    return snapshot;
  })();
  pending.set(key, request);
  try {
    return await request;
  } finally {
    if (pending.get(key) === request) pending.delete(key);
  }
}
