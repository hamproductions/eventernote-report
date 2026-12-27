import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import type { AttendedList } from '~/shared/types/event';
import { requireComplete } from '../requireComplete';

const list = (missing: number, unverified: number) => ({ data: { events: [], missing, unverified } as AttendedList });

it.each([[1, 0], [0, 2]])('takes a list with %i missing and %i unverified events for a failed one', async (missing, unverified) => {
  const client = new QueryClient();
  let answer = list(missing, unverified);
  const query = { queryKey: ['events', 'demo'], queryFn: async () => answer };
  const story = new QueryObserver(client, { ...query, select: requireComplete });
  const failed = await story.refetch();
  expect(failed).toMatchObject({ isError: true, isSuccess: false, error: new Error('Could not load events') });
  expect(client.getQueryData(query.queryKey)).toBe(answer);
  answer = list(0, 0);
  expect(await story.refetch()).toMatchObject({ isError: false, isSuccess: true, data: answer });
  client.clear();
});
