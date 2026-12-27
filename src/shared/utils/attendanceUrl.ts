export function attendanceUrl(
  userId: string,
  range: { start: string | null; end: string | null },
  extra: Record<string, string> = {},
  path = 'events/user',
  suffix = ''
): string {
  const params = new URLSearchParams(extra);
  if (range.start) params.set('startDate', range.start);
  if (range.end) params.set('endDate', range.end);
  return `/api/${path}/${encodeURIComponent(userId)}${suffix}?${params}`;
}
