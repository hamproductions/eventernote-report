import { reportServerError } from '../services/errorReporting';
import { Elysia, t } from 'elysia';
import { searchEvents } from '../crawlers';
import type { SearchedEvent } from '../crawlers';
import type { AttendedList } from '../../shared/types/event';
import { cache } from '../services/cache';
import { answerInTime, WAIT_SECONDS } from '../services/answerInTime';
import { fetchAttendedList, getAttendanceProgress } from '../crawlers/attendedEvents';
import { attendanceCacheKey, fetchFirstList, fetchRegisteredList, forgetRegisteredEvents } from '../crawlers/registeredEvents';
import { fetchSchedule, scheduleMonthRange } from '../services/schedules';

export const eventRoutes = new Elysia({ prefix: '/events' })
  .get('/user/:userId/schedule', async ({ params, query, set }) => {
    try {
      scheduleMonthRange(query.month);
    } catch (error) {
      set.status = 400;
      return { success: false, error: error instanceof Error ? error.message : 'Invalid month' };
    }
    try {
      return { success: true, data: await fetchSchedule(params.userId, query.month) };
    } catch (error) {
      reportServerError(error, 'events');
      set.status = 502;
      return { success: false, error: error instanceof Error ? error.message : 'Could not load schedule' };
    }
  }, {
    params: t.Object({ userId: t.String({ minLength: 1, maxLength: 100, pattern: '^[a-zA-Z0-9_-]+$' }) }),
    query: t.Object({ month: t.String() })
  })
  .get('/user/:userId/progress', ({ params, query }) =>
    getAttendanceProgress(params.userId, query.startDate, query.endDate), {
    params: t.Object({ userId: t.String() }),
    query: t.Object({ startDate: t.Optional(t.String()), endDate: t.Optional(t.String()) })
  })
  .get(
    '/user/:userId',
    async ({ params, query, set }) => {
      const { userId } = params;
      const { startDate, endDate, refresh, includeArtists } = query;
      const skipArtists = includeArtists === '0' || includeArtists === 'false';

      try {
        const cacheKey = attendanceCacheKey(userId, startDate, endDate);
        if (refresh === '1') {
          cache.delete(cacheKey);
          forgetRegisteredEvents(userId, startDate, endDate);
        }
        const cached = cache.get<AttendedList>(cacheKey);
        const readList = query.wait ? fetchFirstList : fetchRegisteredList;
        const work: Promise<AttendedList & { searching?: number }> = cached
          ? Promise.resolve(cached)
          : skipArtists
            ? readList(userId, startDate, endDate).then(list => ({ ...list, unverified: 0 }))
            : fetchAttendedList(userId, startDate, endDate);
        const answer = query.wait ? await answerInTime(work, WAIT_SECONDS) : { done: true as const, value: await work };
        if (!answer.done) {
          set.status = 202;
          return { success: true, pending: true, progress: getAttendanceProgress(userId, startDate, endDate) };
        }
        const { events, missing, unread, unverified, searching = 0 } = answer.value;
        return {
          success: true,
          data: { events, totalCount: events.length, missing, unread, unverified, searching, cached: Boolean(cached) }
        };
      } catch (error) {
        reportServerError(error, 'events');
        console.error('❌ Error fetching events:', error instanceof Error ? error.message : error);
        return {
          success: false,
          error: {
            code: 'FETCH_ERROR',
            message: error instanceof Error ? error.message : 'Failed to fetch events'
          }
        };
      }
    },
    {
      params: t.Object({
        userId: t.String()
      }),
      query: t.Object({
        startDate: t.Optional(t.String()),
        endDate: t.Optional(t.String()),
        refresh: t.Optional(t.String()),
        includeArtists: t.Optional(t.String()),
        wait: t.Optional(t.String())
      })
    }
  )

  .get(
    '/search',
    async ({ query }) => {
      const { q, limit = 20 } = query;

      try {
        console.log(`🔍 Searching events for keyword: ${q}`);

        const cacheKey = `search:${q}:${limit}`;
        const cachedEvents = cache.get<SearchedEvent[]>(cacheKey);

        if (cachedEvents) {
          console.log(`📦 Returning ${cachedEvents.length} cached search results`);
          return {
            success: true,
            data: {
              events: cachedEvents,
              totalCount: cachedEvents.length,
              cached: true
            }
          };
        }

        const events = await searchEvents(q, limit);

        return {
          success: true,
          data: {
            events,
            totalCount: events.length,
            cached: false
          }
        };
      } catch (error) {
        reportServerError(error, 'events');
        console.error('❌ Error searching events:', error);
        return {
          success: false,
          error: {
            code: 'FETCH_ERROR',
            message: error instanceof Error ? error.message : 'Failed to search events'
          }
        };
      }
    },
    {
      query: t.Object({
        q: t.String(),
        limit: t.Optional(t.Numeric())
      })
    }
  )

  .get(
    '/:eventId',
    async ({ params }) => {
      const { eventId } = params;
      const href = `/events/${eventId}`;

      try {
        // Scrape event page (will use memory cache internally)
        const { scrapeEventDetails } = await import('../crawlers/eventDetails');
        const details = await scrapeEventDetails(href);

        return {
          success: true,
          data: {
            id: eventId,
            href,
            ...details,
            eventernoteUrl: `https://eventernote.com${href}`
          }
        };
      } catch (error) {
        reportServerError(error, 'events');
        console.error('Error fetching event details:', error);
        return {
          success: false,
          error: {
            code: 'FETCH_ERROR',
            message: error instanceof Error ? error.message : 'Failed to fetch event details'
          }
        };
      }
    },
    {
      params: t.Object({
        eventId: t.String()
      })
    }
  );
