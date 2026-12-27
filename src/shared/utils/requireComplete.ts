import type { AttendedList } from '~/shared/types/event';

/** For places that cannot say that numbers are too low: an incomplete list counts as not loaded. */
export function requireComplete(answer: { data: AttendedList }): { data: AttendedList } {
  if (answer.data.missing || answer.data.unverified) throw new Error('Could not load events');
  return answer;
}
