import { Elysia, t } from 'elysia';
import { fetchVenueDetailsBatch, isValidVenueId } from '../crawlers/venueDetails';

const MAX_PLACE_BATCH_IDS = 20;

export const placeRoutes = new Elysia({ prefix: '/places' })
  .get(
    '/',
    async ({ query, set }) => {
      const rawIds = query.ids
        .split(',')
        .map(part => part.trim())
        .filter(part => part.length > 0);

      if (rawIds.length === 0) {
        set.status = 400;
        return {
          success: false,
          error: {
            code: 'INVALID_IDS',
            message: 'Provide at least one numeric place ID'
          }
        };
      }

      const uniqueIds: string[] = [];
      const seen = new Set<string>();
      for (const id of rawIds) {
        if (!isValidVenueId(id)) {
          set.status = 400;
          return {
            success: false,
            error: {
              code: 'INVALID_IDS',
              message: 'Place IDs must be positive integers'
            }
          };
        }
        if (!seen.has(id)) {
          seen.add(id);
          uniqueIds.push(id);
        }
      }

      if (uniqueIds.length > MAX_PLACE_BATCH_IDS) {
        set.status = 400;
        return {
          success: false,
          error: {
            code: 'TOO_MANY_IDS',
            message: `At most ${MAX_PLACE_BATCH_IDS} unique place IDs are allowed per request`
          }
        };
      }

      const retryErrors = query.retry === '1' || query.retry === 'true';
      const places = await fetchVenueDetailsBatch(uniqueIds, { retryErrors });

      return {
        success: true,
        data: {
          places
        }
      };
    },
    {
      query: t.Object({
        ids: t.String({ minLength: 1, maxLength: 240 }),
        retry: t.Optional(t.String())
      })
    }
  );
