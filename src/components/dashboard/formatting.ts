export type DashboardLocaleTag = 'en-US' | 'ja-JP';

export function formatDashboardNumber(value: number, localeTag: DashboardLocaleTag, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(localeTag, options).format(value);
}

export function formatDashboardDate(
  value: string | Date,
  localeTag: DashboardLocaleTag,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string {
  const date = typeof value === 'string' ? new Date(`${value.slice(0, 10)}T00:00:00`) : value;
  return new Intl.DateTimeFormat(localeTag, options).format(date);
}

export function formatDashboardMonth(value: string, localeTag: DashboardLocaleTag, includeYear = true): string {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(localeTag, includeYear
    ? { month: 'long', year: 'numeric' }
    : { month: 'long' }
  ).format(new Date(year, month - 1, 1));
}

export function formatDashboardWeekday(value: string, localeTag: DashboardLocaleTag): string {
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const index = weekdays.indexOf(value);
  if (index === -1) return value;
  return new Intl.DateTimeFormat(localeTag, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + index)));
}
