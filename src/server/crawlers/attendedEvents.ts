import { cache } from '../services/cache';
import type { AttendedList, EnhancedEvent } from '../../shared/types/event';
import { getTodayJstIso } from '../../shared/utils/dateUtils';
import { BrokenPage, scrapeEventDetails } from './eventDetails';
import { MissingPage } from './readEventernote';
import { attendanceCacheKey, fetchRegisteredList } from './registeredEvents';

const DETAILS_AT_ONCE = 6;
const SECOND_ROUND_MS = 21_000;
const HOUR = 60 * 60;

const pending = new Map<string, Promise<AttendedList>>();
const progress = new Map<string, { stage: string; loaded: number; total: number }>();

const verifiedMonthKey = (userId: string, month: string) => `attended-month-v1:${userId.toLowerCase()}:${month}`;

export function getAttendanceProgress(userId: string, startDate?: string, endDate?: string) {
  const key = attendanceCacheKey(userId, startDate, endDate);
  const running = progress.get(key);
  if (running) return running;
  const cached = cache.get<AttendedList>(key);
  return cached
    ? { stage: 'complete', loaded: cached.events.length, total: cached.events.length }
    : { stage: 'listing', loaded: 0, total: 0 };
}

export async function fetchAttendedList(userId: string, startDate?: string, endDate?: string): Promise<AttendedList> {
  const key = attendanceCacheKey(userId, startDate, endDate);
  const cached = cache.get<AttendedList>(key);
  if (cached) return cached;
  let request = pending.get(key);
  if (!request) {
    request = crawlAttendedEvents(userId, startDate, endDate).finally(() => {
      pending.delete(key);
      progress.delete(key);
    });
    pending.set(key, request);
  }
  return request;
}

export async function fetchAttendedEvents(
  userId: string,
  options: { limit?: number; startDate?: string; endDate?: string } = {}
): Promise<EnhancedEvent[]> {
  const { events } = await fetchAttendedList(userId, options.startDate, options.endDate);
  return events.slice(0, options.limit || 10000);
}

/** `isUnread`: the page did not arrive, so another try can help. A page that is gone or says something else stays that way. */
async function verifyEvent(event: EnhancedEvent): Promise<{ event: EnhancedEvent; isUnread: boolean }> {
  let isUnread = false;
  for (const refresh of [false, true]) {
    const details = await scrapeEventDetails(event.href, refresh).catch((error: unknown) => {
      isUnread = !(error instanceof MissingPage || error instanceof BrokenPage);
      return null;
    });
    if (details) isUnread = false;
    if (details?.date !== event.date.slice(0, 10)) continue;
    return {
      isUnread,
      event: {
        ...event,
        name: details.name,
        place: details.place,
        venueHref: details.venueHref ?? (event.place === details.place ? event.venueHref : undefined),
        artists: details.artists,
        attendees: event.attendees ?? details.attendees
      }
    };
  }
  return { isUnread, event: { ...event, detailsMissing: true } };
}

function readVerifiedMonths(userId: string, events: EnhancedEvent[]): Map<string, EnhancedEvent> {
  const verified = new Map<string, EnhancedEvent>();
  for (const month of new Set(events.map(event => event.date.slice(0, 7)))) {
    for (const event of cache.get<EnhancedEvent[]>(verifiedMonthKey(userId, month)) ?? []) verified.set(event.href, event);
  }
  return verified;
}

function keepVerifiedMonths(userId: string, events: EnhancedEvent[], known: Map<string, EnhancedEvent>) {
  const thisMonth = getTodayJstIso().slice(0, 7);
  const months = new Map<string, EnhancedEvent[]>();
  for (const event of events) {
    const month = event.date.slice(0, 7);
    if (month < thisMonth && !event.detailsMissing) months.set(month, [...(months.get(month) ?? []), event]);
  }
  for (const [month, verified] of months) {
    if (verified.some(event => !known.has(event.href))) cache.set(verifiedMonthKey(userId, month), verified, 7 * 24 * HOUR);
  }
}

async function crawlAttendedEvents(userId: string, startDate?: string, endDate?: string): Promise<AttendedList> {
  const key = attendanceCacheKey(userId, startDate, endDate);
  progress.set(key, { stage: 'listing', loaded: 0, total: 0 });
  const { events, missing, unread = 0 } = await fetchRegisteredList(userId, startDate, endDate);
  const known = readVerifiedMonths(userId, events);
  const verified: EnhancedEvent[] = new Array(events.length);
  const unreadDetails = new Set<number>();
  let loaded = 0;
  const verify = async (open: number[]) => {
    await Promise.all(Array.from({ length: DETAILS_AT_ONCE }, async () => {
      for (let index = open.shift(); index !== undefined; index = open.shift()) {
        const event = events[index];
        const earlier = known.get(event.href);
        const answer = earlier?.date === event.date ? { event: earlier, isUnread: false } : await verifyEvent(event);
        verified[index] = answer.event;
        if (answer.isUnread) unreadDetails.add(index);
        else unreadDetails.delete(index);
        if (!verified[index].detailsMissing) loaded++;
        progress.set(key, { stage: 'details', loaded, total: events.length });
      }
    }));
    return events.flatMap((_, index) => verified[index].detailsMissing ? [index] : []);
  };
  progress.set(key, { stage: 'details', loaded, total: events.length });
  const open = await verify(events.map((_, index) => index));
  if (open.length) {
    await new Promise(resolve => setTimeout(resolve, SECOND_ROUND_MS));
    await verify(open);
  }
  keepVerifiedMonths(userId, verified, known);
  const list = { events: verified, missing, unread: unread + unreadDetails.size, unverified: verified.filter(event => event.detailsMissing).length };
  cache.set(key, list, list.missing || list.unverified ? 2 * 60 : HOUR);
  return list;
}
