import { parseHTML } from 'linkedom';
import { cache } from '../services/cache';
import { readBlock, recoverRows } from './completeList';
import { readEventernote, TooBusy } from './readEventernote';

interface CatalogEvent {
  href: string;
  date: string;
}

interface ArtistCatalog {
  name: string;
  events: CatalogEvent[];
}

const PAGE_SIZE = 128;
const pending = new Map<string, Promise<ArtistCatalog>>();
const LISTS_AT_ONCE = 4;
const MAX_LISTS_WAITING = 40;
const listsWaiting: (() => void)[] = [];
let listsActive = 0;

async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (listsActive >= LISTS_AT_ONCE) {
    if (listsWaiting.length >= MAX_LISTS_WAITING) throw new TooBusy('Too many artist lists are waiting; retry later');
    await new Promise<void>(resolve => listsWaiting.push(resolve));
  } else listsActive++;
  try {
    return await work();
  } finally {
    const next = listsWaiting.shift();
    if (next) next();
    else listsActive--;
  }
}

async function readPage(href: string, page: number, limit: number) {
  const { document } = parseHTML(await readEventernote(`https://www.eventernote.com${href}/events?limit=${limit}&page=${page}&order=DESC`, 1));
  const name = document.querySelector('div.span8.page h2')?.textContent?.trim()
    .replace(/のイベント・ライブ情報一覧$/, '');
  const text = document.querySelector('div.span8.page')?.textContent ?? '';
  const expected = text.includes('イベント情報はありません') ? 0 : Number(text.match(/(\d+)件のイベント/)?.[1]);
  if (!name || !Number.isFinite(expected)) throw new Error('Artist catalog not found');
  const events = Array.from(document.querySelectorAll('div.gb_event_list > ul > li')).map(row => {
    const href = row.querySelector('div.event > h4 > a')?.getAttribute('href');
    const date = row.querySelector('div.date > p')?.textContent?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (!href || !date) throw new Error('Incomplete artist event');
    return { href, date };
  });
  return { name, expected, events };
}

async function crawlCatalog(href: string, startDate?: string, endDate?: string): Promise<ArtistCatalog> {
  const first = await readPage(href, 1, PAGE_SIZE);
  const { name, expected } = first;
  const found = new Map<string, CatalogEvent>();
  const readRows = async (limit: number, page: number) =>
    limit === PAGE_SIZE && page === 1 ? first.events : (await readPage(href, page, limit)).events;
  let coversRange = false;
  for (let start = 0; start < expected && !coversRange; start += PAGE_SIZE) {
    const { missing } = await readBlock(readRows, start, PAGE_SIZE, expected, found);
    await recoverRows(readRows, start, PAGE_SIZE, expected, missing, found);
    if (found.size < Math.min(start + PAGE_SIZE, expected)) throw new Error('Artist catalog is incomplete');
    coversRange = Boolean(startDate) && [...found.values()].some(event => event.date < startDate!);
  }
  return {
    name,
    events: [...found.values()]
      .filter(event => (!startDate || event.date >= startDate) && (!endDate || event.date <= endDate))
      .sort((a, b) => b.date.localeCompare(a.date))
  };
}

const catalogKey = (href: string, startDate?: string, endDate?: string) =>
  `artist-catalog-v4:${href.match(/\/(\d+)$/)?.[1]}:${startDate || 'all'}:${endDate || 'all'}`;

export function isCatalogStored(href: string, startDate?: string, endDate?: string): boolean {
  return cache.get<ArtistCatalog>(catalogKey(href, startDate, endDate)) !== null;
}

export async function fetchArtistCatalog(href: string, startDate?: string, endDate?: string): Promise<ArtistCatalog> {
  if (!/\/\d+$/.test(href)) throw new Error('Invalid artist URL');
  const key = catalogKey(href, startDate, endDate);
  const cached = cache.get<ArtistCatalog>(key);
  if (cached) return cached;
  let request = pending.get(key);
  if (!request) {
    request = inTurn(() => crawlCatalog(href, startDate, endDate)).then(result => {
      cache.set(key, result, 6 * 60 * 60);
      return result;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}
