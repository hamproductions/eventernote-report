export interface FakeEvent {
  id: number;
  date: string;
  venue?: string;
  artists?: number[];
}

const row = ({ id, date, venue = 'Hall' }: FakeEvent) => `<li class="clearfix past">
  <div class="date"><p>${date} (木)</p></div>
  <div class="event"><h4><a href="/events/${id}">Event ${id}</a></h4>
  <div class="place">会場: <a href="/places/1">${venue}</a></div></div>
  <div class="note_count"><p>5</p></div></li>`;

const list = (rows: string[]) => `<div class="gb_event_list clearfix"><ul>${rows.join('')}</ul></div>`;

/** Copies how Eventernote drops events its own store has lost and repeats the last rows to fill the page. */
export class FakeEventernote {
  requests: string[] = [];
  /** The calendar page lists so many of the newest events. None stands for months further back. */
  rowsShown = 30;
  readonly events: FakeEvent[];

  constructor(events: FakeEvent[], private lost = new Set<number>(), private neverReturns = new Set<number>(), private userId = 'DemoUser') {
    this.events = [...events].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }

  private page(events: FakeEvent[], query: URLSearchParams): string[] {
    const limit = Number(query.get('limit') ?? 100);
    const start = (Number(query.get('page') ?? 1) - 1) * limit;
    const asked = events.slice(start, start + limit);
    if (asked.every(event => this.lost.has(event.id))) asked.forEach(event => !this.neverReturns.has(event.id) && this.lost.delete(event.id));
    const kept = asked.filter(event => !this.lost.has(event.id));
    return [...kept, ...kept.slice(-(asked.length - kept.length) || kept.length)].slice(0, asked.length).map(row);
  }

  read(url: string): string {
    this.requests.push(url);
    const { pathname, searchParams } = new URL(url);
    const detail = pathname.match(/^\/events\/(\d+)$/);
    if (detail) return this.detail(Number(detail[1]));
    const actor = pathname.match(/^\/actors\/[^/]+\/(\d+)\/events$/);
    if (actor) {
      const events = this.events.filter(event => event.artists?.includes(Number(actor[1])));
      return `<div class="span8 page"><h2>Artist ${actor[1]}のイベント・ライブ情報一覧</h2><p>${events.length}件のイベント</p>${list(this.page(events, searchParams))}</div>`;
    }
    if (/^\/users\/[^/]+$/.test(pathname)) return this.profile();
    if (searchParams.has('year')) {
      const month = `${searchParams.get('year')}-${searchParams.get('month')!.padStart(2, '0')}`;
      return list(this.page(this.events.filter(event => event.date.startsWith(month)), searchParams));
    }
    if (!searchParams.has('limit')) searchParams.set('limit', String(this.rowsShown));
    return this.calendar() + list(this.page(this.events, searchParams));
  }

  private calendar(): string {
    const months = new Map<string, number>();
    for (const { date } of this.events) months.set(date.slice(0, 7), (months.get(date.slice(0, 7)) ?? 0) + 1);
    const links = [...months].map(([month, count]) =>
      `<a href="/users/${this.userId}/events/?year=${month.slice(0, 4)}&month=${Number(month.slice(5))}">${count}</a>`);
    return `<html><head><title>${this.userId}の参加イベント一覧 (${this.events.length})</title></head><body>${links.join('')}</body></html>`;
  }

  private detail(id: number): string {
    const event = this.events.find(item => item.id === id)!;
    const artists = (event.artists ?? []).map(artist => `<li><a href="/actors/a/${artist}">Artist ${artist}</a></li>`);
    return `<div class="span8 page"><h2>Event ${id}</h2></div><table class="table">
      <tr><td>開催日時</td><td>${event.date}</td></tr>
      <tr><td>開催場所</td><td><a href="/places/1">${event.venue ?? 'Hall'}</a></td></tr>
      <tr><td>出演者</td><td><ul class="actors">${artists.join('')}</ul></td></tr></table>`;
  }

  private profile(): string {
    const artists = [...new Set(this.events.flatMap(event => event.artists ?? []))].slice(0, 12);
    return `<div class="gb_users_side_profile"><h2 class="name1">${this.userId}</h3><h3 class="name2">Demo</h3></div>
      <div><h2>お気に入り声優/アーティスト</h2><ul class="gb_actors_list">${artists.map(id =>
        `<li class="c${this.events.filter(event => event.artists?.includes(id)).length}"><a href="/actors/a/${id}">Artist ${id}</a></li>`).join('')}</ul></div>`;
  }
}
