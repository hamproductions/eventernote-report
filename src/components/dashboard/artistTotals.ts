/**
 * How many events each artist had in the range. The artists' lists are kept longer than the visitor's own events,
 * so an event added since then is missing there, and nobody can have been to more events than there were.
 */
export function countArtistEvents(
  artists: { name: string; eventDates: string[] }[],
  attended: Map<string, number> | undefined,
  start: string | undefined,
  end: string
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { name, eventDates } of artists) {
    if (!eventDates?.length) continue;
    const listed = eventDates.filter(date => (!start || date >= start) && date <= end).length;
    totals.set(name, Math.max(listed, attended?.get(name) ?? 0));
  }
  return totals;
}
