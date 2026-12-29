import { parseHTML } from 'linkedom';
import { cache } from '../services/cache';
import { answerInTime } from '../services/answerInTime';
import type { EnhancedEvent } from '../../shared/types/event';
import { getTodayJstIso } from '../../shared/utils/dateUtils';
import { blockSize, readBlock, recoverRows } from './completeList';
import { readEventernote } from './readEventernote';

const ORIGIN = 'https://www.eventernote.com';
const HOUR = 60 * 60;
const FULL_LIST_MONTHS = 24;
const FIRST_MONTH = '2000-01';
const MONTHS_AT_ONCE = 4;
/** The calendar page shows so many of the newest events by itself. It may be asked for more, but never for a slow, huge page. */
const ROWS_SHOWN = 30;
const MAX_ROWS = 300;
const SPARE_ROWS = 10;
/** A little less than a day, so that somebody who comes at the same time every day is not one minute too early. */
const OLDER_MONTHS_AFTER = 20 * HOUR;

export interface RegisteredList {
  events: EnhancedEvent[];
  missing: number;
  unread: number;
}

interface CalendarMonth {
  key: string;
  href: string;
  count: number;
}

async function inParallel<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: MONTHS_AT_ONCE }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) await work(item);
  }));
}

const pending = new Map<string, Promise<RegisteredList>>();
const firstLists = new Map<string, RegisteredList>();

export function attendanceCacheKey(userId: string, startDate?: string, endDate?: string): string {
  return `events-v4:${userId.toLowerCase()}:${startDate || 'all'}:${endDate || 'all'}`;
}

const listKey = (userId: string, startDate?: string, endDate?: string) =>
  `registered-${attendanceCacheKey(userId, startDate, endDate)}`;
const loadedAtKey = (userId: string, startDate?: string, endDate?: string) =>
  `registered-loaded-at:${attendanceCacheKey(userId, startDate, endDate)}`;
const monthKey = (userId: string, month: string) => `registered-month-v1:${userId.toLowerCase()}:${month}`;
const calendarKey = (userId: string) => `registered-calendar-v1:${userId.toLowerCase()}`;

interface KnownCalendar {
  months: { key: string; count: number }[];
  /** When the older months were last compared with the page, and from which month on. */
  checkedAt: number;
  checkedFrom: string;
}

function lastMonth(): string {
  const [year, month] = getTodayJstIso().split('-').map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

/**
 * An event swapped for another one leaves the count of its month unchanged. The page with the calendar lists the newest events
 * too, so it is asked for as many rows as the months people still correct have, and once a day for the older months as well.
 */
function rowsToAsk({ months }: KnownCalendar, from: string, to: string): number {
  const rows = (isWanted: (month: string) => boolean) => months.reduce((sum, { key, count }) => sum + (isWanted(key) ? count : 0), 0);
  const needed = rows(month => month >= from);
  if (needed <= ROWS_SHOWN || from > to || rows(month => month > to) >= MAX_ROWS) return ROWS_SHOWN;
  return Math.min(MAX_ROWS, needed + SPARE_ROWS);
}

export async function parseEventRows(html: string): Promise<EnhancedEvent[]> {
  const chunks = html.split(/<li(?=[^>]*>\s*<div class="date")/).slice(1);
  const events: EnhancedEvent[] = [];
  for (const [index, chunk] of chunks.entries()) {
    if (index % 100 === 99) await new Promise(resolve => setTimeout(resolve, 0));
    const { document: row } = parseHTML(`<html><body><li${chunk}</body></html>`);
    const link = row.querySelector('div.event > h4 > a');
    const href = link?.getAttribute('href');
    const name = link?.textContent?.trim();
    const date = row.querySelector('div.date > p')?.textContent?.trim();
    const placeLink = row.querySelector('div.place > a');
    const venueHref = placeLink?.getAttribute('href')?.trim();
    const attendees = Number(row.querySelector('div.note_count p')?.textContent?.trim());
    if (!href || !name || !date) throw new Error('Incomplete attendance entry');
    const parsedDate = new Date(`${date.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) throw new Error(`Invalid date for ${href}`);
    events.push({
      name,
      href,
      date,
      place: placeLink?.textContent?.trim() || '',
      venueHref: venueHref && /^\/places\/\d+$/.test(venueHref) ? venueHref : undefined,
      artists: [],
      attendees: Number.isFinite(attendees) ? attendees : undefined,
      parsedDate,
      dayOfWeek: parsedDate.toLocaleDateString('en-US', { weekday: 'long' }),
      month: parsedDate.toLocaleDateString('en-US', { month: 'long' }),
      year: parsedDate.getFullYear()
    });
  }
  return events;
}

async function readCalendar(userId: string, rows: number): Promise<{ months: CalendarMonth[]; newest: Map<string, EnhancedEvent[]> }> {
  const path = `/users/${encodeURIComponent(userId)}/events`;
  const html = await readEventernote(`${ORIGIN}${path}${rows > ROWS_SHOWN ? `?limit=${rows}` : ''}`, 2);
  const { document } = parseHTML(html);
  const expected = Number(document.title.match(/参加イベント一覧 \((\d+)\)/)?.[1]);
  if (!Number.isFinite(expected)) throw new Error('Attendance list not found');
  const months = Array.from(document.querySelectorAll('a'))
    .map(link => ({ href: link.getAttribute('href') ?? '', count: Number(link.textContent) }))
    .filter(({ href }) => href.toLowerCase().startsWith(`${path.toLowerCase()}/?year=`) && href.includes('&month='))
    .map(({ href, count }) => {
      const query = new URL(href, ORIGIN).searchParams;
      return { key: `${query.get('year')}-${query.get('month')!.padStart(2, '0')}`, href, count };
    });
  if (months.reduce((sum, month) => sum + month.count, 0) !== expected) {
    throw new Error('Attendance calendar does not reconcile with registrations');
  }
  return { months, newest: byMonth(await parseEventRows(html).catch(() => [])) };
}

/** Each event once, because Eventernote repeats rows in place of events it could not load. */
function byMonth(rows: EnhancedEvent[]): Map<string, EnhancedEvent[]> {
  const months = new Map<string, EnhancedEvent[]>();
  for (const event of new Map(rows.map(row => [row.href, row])).values()) {
    const key = event.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), event]);
  }
  return months;
}

interface OpenMonth {
  month: CalendarMonth;
  found: Map<string, EnhancedEvent>;
  missing: number;
  error?: unknown;
}

const monthReader = (month: CalendarMonth) => async (limit: number, page: number) =>
  parseEventRows(await readEventernote(`${ORIGIN}${month.href}&limit=${limit}&page=${page}`, 2));

async function readMonth(month: CalendarMonth): Promise<OpenMonth> {
  const found = new Map<string, EnhancedEvent>();
  try {
    const { missing } = await readBlock(monthReader(month), 0, blockSize(month.count), month.count, found);
    return { month, found, missing };
  } catch (error) {
    return { month, found, missing: month.count, error };
  }
}

async function recoverMonth(read: OpenMonth): Promise<void> {
  const { month, found, missing } = read;
  const size = blockSize(month.count);
  try {
    const open = found.size ? missing : (await readBlock(monthReader(month), 0, size, month.count, found)).missing;
    await recoverRows(monthReader(month), 0, size, month.count, open, found);
    read.error = undefined;
  } catch (error) {
    read.error = error;
    console.error(`Could not recover every event of ${month.key}:`, error instanceof Error ? error.message : error);
  }
}

async function readFullList(userId: string): Promise<Map<string, EnhancedEvent[]>> {
  try {
    return byMonth(await parseEventRows(await readEventernote(`${ORIGIN}/users/${encodeURIComponent(userId)}/events?limit=10000`, 2)));
  } catch (error) {
    console.error('Full attendance list unavailable, reading months:', error instanceof Error ? error.message : error);
    return new Map();
  }
}

async function crawlRegisteredEvents(userId: string, startDate?: string, endDate?: string): Promise<RegisteredList> {
  const from = startDate?.slice(0, 7) ?? FIRST_MONTH;
  const to = endDate?.slice(0, 7) ?? '9999-12';
  const known = cache.get<KnownCalendar>(calendarKey(userId));
  const isOlderDue = !known || Date.now() - known.checkedAt >= OLDER_MONTHS_AFTER * 1000 || from < known.checkedFrom;
  const { months: all, newest } = await readCalendar(userId, known ? rowsToAsk(known, isOlderDue ? from : lastMonth(), to) : ROWS_SHOWN);
  cache.set(calendarKey(userId), {
    months: all.map(({ key, count }) => ({ key, count })),
    checkedAt: known && isOlderDue ? Date.now() : known?.checkedAt ?? 0,
    checkedFrom: isOlderDue ? from : known.checkedFrom
  } satisfies KnownCalendar, 7 * 24 * HOUR);
  const months = all.filter(({ key }) => key >= from && key <= to);
  const lists = new Map<string, RegisteredList>();
  const keep = (month: CalendarMonth, list: RegisteredList) => {
    lists.set(month.key, list);
    if (!list.missing) cache.set(monthKey(userId, month.key), { count: month.count, events: list.events }, 7 * 24 * HOUR);
  };
  for (const month of months) {
    const listed = newest.get(month.key);
    if (listed?.length === month.count) {
      keep(month, { events: listed, missing: 0, unread: 0 });
      continue;
    }
    const cached = cache.get<{ count: number; events: EnhancedEvent[] }>(monthKey(userId, month.key));
    if (cached?.count === month.count) lists.set(month.key, { events: cached.events, missing: 0, unread: 0 });
  }

  let open = months.filter(month => !lists.has(month.key));
  if (open.length > FULL_LIST_MONTHS) {
    const full = await readFullList(userId);
    for (const month of open) {
      const events = full.get(month.key);
      if (events?.length === month.count) keep(month, { events, missing: 0, unread: 0 });
    }
    open = open.filter(month => !lists.has(month.key));
  }
  const key = listKey(userId, startDate, endDate);
  const joinMonths = (): RegisteredList => {
    const read = [...lists.values()];
    return {
      events: read.flatMap(({ events }) => events)
        .filter(({ date }) => (!startDate || date.slice(0, 10) >= startDate) && (!endDate || date.slice(0, 10) <= endDate))
        .sort((a, b) => b.date.localeCompare(a.date)),
      missing: read.reduce((sum, { missing }) => sum + missing, 0),
      unread: read.reduce((sum, { unread }) => sum + unread, 0)
    };
  };
  const update = ({ month, found, error }: OpenMonth) => {
    const missing = Math.max(0, month.count - found.size);
    keep(month, { events: [...found.values()], missing, unread: error ? missing : 0 });
  };

  const incomplete: OpenMonth[] = [];
  await inParallel(open, async month => {
    const read = await readMonth(month);
    update(read);
    if (read.missing > 0) incomplete.push(read);
  });
  const failed = incomplete.find(read => read.error);
  if (failed && ![...lists.values()].some(({ events }) => events.length)) throw failed.error;
  if (incomplete.length) {
    firstLists.set(key, joinMonths());
    await inParallel(incomplete, async month => {
      await recoverMonth(month);
      update(month);
      firstLists.set(key, joinMonths());
    });
  }

  const list = joinMonths();
  const ttl = list.missing ? 2 * 60 : HOUR;
  cache.set(key, list, ttl);
  cache.set(loadedAtKey(userId, startDate, endDate), new Date().toISOString(), ttl);
  return list;
}

export async function fetchRegisteredList(userId: string, startDate?: string, endDate?: string): Promise<RegisteredList> {
  const key = listKey(userId, startDate, endDate);
  const cached = cache.get<RegisteredList>(key);
  if (cached) return cached;
  let request = pending.get(key);
  if (!request) {
    request = crawlRegisteredEvents(userId, startDate, endDate).finally(() => {
      pending.delete(key);
      firstLists.delete(key);
    });
    pending.set(key, request);
  }
  return request;
}

/** Answers as soon as every month is read once, while events that Eventernote left out are still being looked for. */
export async function fetchFirstList(userId: string, startDate?: string, endDate?: string): Promise<RegisteredList & { searching: number }> {
  const key = listKey(userId, startDate, endDate);
  const work = fetchRegisteredList(userId, startDate, endDate);
  while (true) {
    const answer = await answerInTime(work, 0.2);
    if (answer.done) return { ...answer.value, searching: 0 };
    const first = firstLists.get(key);
    if (first) return { events: first.events, missing: 0, unread: 0, searching: first.missing };
  }
}

export async function fetchRegisteredEvents(userId: string, startDate?: string, endDate?: string): Promise<EnhancedEvent[]> {
  return (await fetchRegisteredList(userId, startDate, endDate)).events;
}

export function registeredLoadedAt(userId: string, startDate?: string, endDate?: string): string | null {
  return cache.get<string>(loadedAtKey(userId, startDate, endDate));
}

export function forgetRegisteredEvents(userId: string, startDate?: string, endDate?: string): void {
  cache.delete(listKey(userId, startDate, endDate));
  cache.delete(loadedAtKey(userId, startDate, endDate));
  const from = startDate?.slice(0, 7) ?? FIRST_MONTH;
  const year = Number(endDate?.slice(0, 4) ?? new Date().getUTCFullYear() + 1);
  for (let index = 11; ; index--) {
    const month = new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 7);
    if (month < from) break;
    cache.delete(monthKey(userId, month));
  }
}
