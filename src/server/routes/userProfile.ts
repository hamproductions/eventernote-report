import { reportServerError } from '../services/errorReporting';
import { Elysia, t } from 'elysia';
import { fetchUserProfile } from '../crawlers/userProfile';
import { fetchArtistsTotalEvents } from '../crawlers/artistTotalEvents';
import { cache } from '../services/cache';
import type { UserProfile } from '../crawlers/userProfile';
import { fetchRegisteredEvents } from '../crawlers/registeredEvents';
import { answerInTime, WAIT_SECONDS } from '../services/answerInTime';
import { fetchUserConnections, type ConnectedUser } from '../crawlers/userConnections';

interface UserProfileWithAttendance extends UserProfile {
  failedArtists: string[];
  artistAttendance: {
    name: string;
    href: string;
    userCount: number;
    totalEvents: number;
    percentage: number;
    eventDates: string[];
  }[];
}

const HOUR = 60 * 60;
const pending = new Map<string, Promise<UserProfileWithAttendance>>();

async function readProfile(userId: string): Promise<UserProfile> {
  const key = `user-profile-basic-v1:${userId.toLowerCase()}`;
  const cached = cache.get<UserProfile>(key);
  if (cached) return cached;
  const profile = await fetchUserProfile(userId);
  cache.set(key, profile, HOUR);
  return profile;
}

async function readProfileWithAttendance(userId: string, startDate?: string, endDate?: string, refresh = false) {
  const key = `user-profile-v4:${userId.toLowerCase()}:${startDate || 'all'}:${endDate || 'all'}`;
  if (refresh) cache.delete(key);
  const cached = cache.get<UserProfileWithAttendance>(key);
  if (cached) return cached;
  let request = pending.get(key);
  if (!request) {
    request = crawlProfileAttendance(userId, startDate, endDate).then(profile => {
      cache.set(key, profile, profile.failedArtists.length ? 60 : HOUR);
      return profile;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}

async function crawlProfileAttendance(userId: string, startDate?: string, endDate?: string): Promise<UserProfileWithAttendance> {
  const profile = await readProfile(userId);
  const ranked = [...profile.favoriteArtists]
    .sort((a, b) => b.attendanceCount - a.attendanceCount)
    .slice(0, 10);
  const [{ counts, failed }, registrations] = await Promise.all([
    fetchArtistsTotalEvents(ranked, startDate, endDate),
    fetchRegisteredEvents(userId, startDate, endDate)
  ]);
  const registeredIds = new Set(registrations.map(event => event.href));
  const byHref = new Map(counts.map(count => [count.href, count]));
  return {
    ...profile,
    failedArtists: failed,
    artistAttendance: ranked.flatMap(({ name, href }) => {
      const count = byHref.get(href);
      if (!count) return [];
      const userCount = count.eventIds.filter(id => registeredIds.has(id)).length;
      return [{
        name,
        href,
        userCount,
        totalEvents: count.totalEvents,
        percentage: count.totalEvents ? Math.round((userCount / count.totalEvents) * 1000) / 10 : 0,
        eventDates: count.eventDates
      }];
    })
  };
}

export const userProfileRoutes = new Elysia({ prefix: '/user-profile' })
  .get(
    '/:userId/connections',
    async ({ params }) => {
      const cacheKey = `user-connections:${params.userId}`;
      const cached = cache.get<{ following: ConnectedUser[]; followers: ConnectedUser[] }>(cacheKey);
      if (cached) {
        return { success: true, data: cached };
      }

      try {
        const [following, followers] = await Promise.all([
          fetchUserConnections(params.userId, 'following'),
          fetchUserConnections(params.userId, 'follower')
        ]);
        const data = { following, followers };
        cache.set(cacheKey, data, 6 * 60 * 60);
        return { success: true, data };
      } catch (error) {
        reportServerError(error, 'userProfile');
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to fetch followers'
        };
      }
    },
    {
      params: t.Object({
        userId: t.String()
      })
    }
  )
  .get(
    '/:userId',
    async ({ params, query, set }) => {
      const { userId } = params;
      const { startDate, endDate } = query;
      try {
        const work: Promise<UserProfile> = query.basic
          ? readProfile(userId)
          : readProfileWithAttendance(userId, startDate, endDate, query.refresh === '1');
        const answer = query.wait ? await answerInTime(work, WAIT_SECONDS) : { done: true as const, value: await work };
        if (!answer.done) {
          set.status = 202;
          return { success: true, pending: true };
        }
        return { success: true, data: answer.value };
      } catch (error) {
        reportServerError(error, 'userProfile');
        console.error('❌ Error fetching user profile:', error instanceof Error ? error.message : error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to fetch user profile'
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
        basic: t.Optional(t.String()),
        refresh: t.Optional(t.String()),
        wait: t.Optional(t.String())
      })
    }
  );
