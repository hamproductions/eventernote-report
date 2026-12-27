import { fetchArtistCatalog } from './artistCatalog';

const ARTISTS_AT_ONCE = 3;

export interface ArtistEventCount {
  name: string;
  href: string;
  totalEvents: number;
  eventDates: string[];
  eventIds: string[];
}

export async function fetchArtistEventDates(artistHref: string, startDate?: string, endDate?: string): Promise<{ totalEvents: number; eventDates: string[] }> {
  const catalog = await fetchArtistCatalog(artistHref, startDate, endDate);
  return { totalEvents: catalog.events.length, eventDates: catalog.events.map(event => event.date) };
}

export async function fetchArtistsTotalEvents(
  artists: { name: string; href: string }[],
  startDate?: string,
  endDate?: string
): Promise<{ counts: ArtistEventCount[]; failed: string[] }> {
  const queue = [...artists];
  const counts: ArtistEventCount[] = [];
  const failed: string[] = [];
  await Promise.all(Array.from({ length: ARTISTS_AT_ONCE }, async () => {
    for (let artist = queue.shift(); artist; artist = queue.shift()) {
      try {
        const { events } = await fetchArtistCatalog(artist.href, startDate, endDate);
        counts.push({
          name: artist.name,
          href: artist.href,
          totalEvents: events.length,
          eventDates: events.map(event => event.date),
          eventIds: events.map(event => event.href)
        });
      } catch (error) {
        console.error('Failed to fetch artist events:', error instanceof Error ? error.message : error);
        failed.push(artist.name);
      }
    }
  }));
  return { counts, failed };
}
