import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import type { AttendedList } from '~/shared/types/event';
import { requireComplete } from '../requireComplete';

const list = (counts: Partial<AttendedList>) => ({ data: { events: [], missing: 0, unverified: 0, unread: 0, ...counts } });

it('takes a list for a failed one while another try can load more', async () => {
  const client = new QueryClient();
  let answer = list({ missing: 3, unread: 1 });
  const query = { queryKey: ['events', 'demo'], queryFn: async () => answer };
  const story = new QueryObserver(client, { ...query, select: requireComplete });
  const failed = await story.refetch();
  expect(failed).toMatchObject({ isError: true, isSuccess: false, error: new Error('Could not load events') });
  expect(client.getQueryData(query.queryKey)).toBe(answer);
  answer = list({ missing: 2 });
  expect(await story.refetch()).toMatchObject({ isError: false, isSuccess: true, data: answer });
  client.clear();
});

it.each([{ missing: 7 }, { unverified: 2 }])('opens a list with events that Eventernote does not show: %o', counts => {
  const answer = list(counts);
  expect(requireComplete(answer)).toBe(answer);
});
