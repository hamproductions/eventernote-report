export interface RecapEnhancedEvent {
  name: string;
  href?: string;
  date: string;
  place?: string;
  venueHref?: string;
  artists?: string[];
  year?: number;
}

export interface RecapViewerEvent {
  id: string;
  date: string;
  name: string;
  venue: string;
  venueId: string;
  actors: Array<{ id: string; name: string }>;
}

export interface RecapViewerLog {
  handle: string;
  year: number;
  events: RecapViewerEvent[];
  allEvents?: RecapViewerEvent[];
  favorites: string[];
  favoritesOnly: boolean;
  previousEvents?: RecapViewerEvent[];
  comparisonCutoff: string;
  cutoffDate: string;
  places?: Record<string, { address: string }>;
}

export interface NormalizedRecapResult {
  log: RecapViewerLog;
  totalInYear: number;
  elapsedCount: number;
  futureExcludedCount: number;
  cutoffDate: string;
  isPartialYear: boolean;
}

export function getTodayJstIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function extractEventId(event: RecapEnhancedEvent, index: number): string {
  const match = event.href?.match(/\/events\/(\d+)/);
  if (match?.[1]) return match[1];
  return `row-${event.date}-${index}`;
}

export function normalizeRecapLog(
  userId: string,
  events: RecapEnhancedEvent[],
  year = 2026,
  todayJstIso = getTodayJstIso(),
  options: { favorites?: string[]; favoritesOnly?: boolean; previousEvents?: RecapEnhancedEvent[]; excludedIds?: string[]; places?: Record<string, { address: string }> } = {}
): NormalizedRecapResult {
  const yearPrefix = `${year}-`;
  const yearEnd = `${year}-12-31`;
  const cutoffDate = todayJstIso < yearEnd ? todayJstIso : yearEnd;
  const isPartialYear = todayJstIso < yearEnd;

  const inYear = events.filter((e) => typeof e.date === 'string' && e.date.startsWith(yearPrefix));
  const excluded = new Set(options.excludedIds ?? []);
  const elapsed = inYear.filter((e) => e.date.slice(0, 10) <= cutoffDate && !excluded.has(e.href?.match(/\/events\/(\d+)/)?.[1] ?? ''));

  const favoriteSet = new Set(options.favorites ?? []);
  const selected = options.favoritesOnly ? elapsed.filter(event => event.artists?.some(name => favoriteSet.has(name))) : elapsed;
  const normalized: RecapViewerEvent[] = selected.map((event, index) => {
    const venue = (event.place ?? '').trim();
    const actors = (event.artists ?? [])
      .map((name) => name.trim())
      .filter(Boolean)
      .filter(name => !options.favoritesOnly || favoriteSet.has(name))
      .map((name) => ({ id: name, name }));
    return {
      id: extractEventId(event, index),
      date: event.date.slice(0, 10),
      name: (event.name ?? '').trim(),
      venue,
      venueId: event.venueHref?.match(/^\/places\/(\d+)$/)?.[1] ?? venue,
      actors,
    };
  });

  return {
    log: {
      handle: userId.trim(),
      year,
      events: normalized,
      allEvents: options.favoritesOnly ? normalizeRecapLog(userId, events, year, todayJstIso, { favorites: [...favoriteSet], excludedIds: options.excludedIds }).log.events : undefined,
      favorites: [...favoriteSet],
      favoritesOnly: options.favoritesOnly ?? false,
      previousEvents: options.previousEvents && normalizeRecapLog(userId, options.previousEvents, year - 1, `${year - 1}${cutoffDate.slice(4)}`, { favorites: [...favoriteSet], favoritesOnly: options.favoritesOnly }).log.events,
      cutoffDate,
      comparisonCutoff: `${year - 1}${cutoffDate.slice(4)}`,
      places: options.places,
    },
    totalInYear: inYear.length,
    elapsedCount: normalized.length,
    futureExcludedCount: inYear.filter(e => e.date.slice(0, 10) > cutoffDate).length,
    cutoffDate,
    isPartialYear,
  };
}
