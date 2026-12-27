import type { AttendedList } from '~/shared/types/event';

/** For places that cannot say that numbers are too low. Only what another try can still load counts, never events that Eventernote itself does not show. */
export function requireComplete(answer: { data: AttendedList }): { data: AttendedList } {
  if (answer.data.unread) throw new Error('Could not load events');
  return answer;
}
