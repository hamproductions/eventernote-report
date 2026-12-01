import { parseHTML } from 'linkedom';
import { cache } from '../services/cache';
import { readEventernote } from './readEventernote';
import type { VenueDetailsResult } from '../../shared/types/venue';
export type { VenueDetailsResult, VenueStatus } from '../../shared/types/venue';

type CachedVenueEntry =
  | { status: 'ok'; name: string; address: string }
  | { status: 'no-address'; name: string }
  | { status: 'not-found' }
  | { status: 'error' };

const TTL_OK_SECONDS = 90 * 24 * 60 * 60;
const TTL_NO_ADDRESS_SECONDS = 7 * 24 * 60 * 60;
const TTL_NOT_FOUND_SECONDS = 24 * 60 * 60;
const TTL_ERROR_SECONDS = 10 * 60;

const MAX_ACTIVE_VENUE_REQUESTS = 2;
const MIN_VENUE_START_GAP_MS = 1000;
const MAX_PENDING_COLD_REQUESTS = 40;
const MAX_QUEUE_WAIT_MS = 30000;
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000;

const pending = new Map<string, Promise<VenueDetailsResult>>();
const coldQueue: Array<(acquired: boolean) => void> = [];
let activeVenueRequests = 0;
let nextVenueStartAt = 0;
let cooldownUntil = 0;

export function isValidVenueId(id: string): boolean {
  return /^[1-9]\d{0,9}$/.test(id);
}

export function venueCacheKey(id: string): string {
  return `venue-v1:${id}`;
}

function toResult(id: string, entry: CachedVenueEntry): VenueDetailsResult {
  const href = `/places/${id}`;
  if (entry.status === 'ok') {
    return { id, href, status: 'ok', name: entry.name, address: entry.address };
  }
  if (entry.status === 'no-address') {
    return { id, href, status: 'no-address', name: entry.name };
  }
  return { id, href, status: entry.status };
}

function abortColdQueue(): void {
  while (coldQueue.length > 0) {
    const waiter = coldQueue.shift();
    waiter?.(false);
  }
}

function triggerRateLimitCooldown(): void {
  cooldownUntil = Math.max(cooldownUntil, Date.now() + RATE_LIMIT_COOLDOWN_MS);
  abortColdQueue();
}

function acquireVenueSlot(): Promise<boolean> {
  if (Date.now() < cooldownUntil) return Promise.resolve(false);
  if (activeVenueRequests < MAX_ACTIVE_VENUE_REQUESTS) {
    activeVenueRequests++;
    return Promise.resolve(true);
  }
  if (coldQueue.length >= MAX_PENDING_COLD_REQUESTS) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>(resolve => {
    const finish = (acquired: boolean) => { clearTimeout(timer); resolve(acquired); };
    const timer = setTimeout(() => {
      const index = coldQueue.indexOf(finish);
      if (index >= 0) coldQueue.splice(index, 1);
      finish(false);
    }, MAX_QUEUE_WAIT_MS);
    coldQueue.push(finish);
  });
}

function releaseVenueSlot(): void {
  if (Date.now() < cooldownUntil) {
    activeVenueRequests--;
    abortColdQueue();
    return;
  }
  const next = coldQueue.shift();
  if (next) next(true);
  else activeVenueRequests--;
}

async function paceVenueStart(): Promise<boolean> {
  const now = Date.now();
  if (now < cooldownUntil) return false;
  const wait = Math.max(0, nextVenueStartAt - now);
  nextVenueStartAt = Math.max(now, nextVenueStartAt) + MIN_VENUE_START_GAP_MS;
  if (wait > 0) {
    await new Promise(resolve => setTimeout(resolve, wait));
  }
  return Date.now() >= cooldownUntil;
}

function parseHttpStatus(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const match = error.message.match(/HTTP (\d{3})/);
  return match ? Number(match[1]) : null;
}

export function parseVenuePage(html: string): CachedVenueEntry {
  const { document } = parseHTML(html);
  const name = document.querySelector('div.gb_place_detail_title h2')?.textContent?.trim();
  const addressRow = Array.from(document.querySelectorAll('div.gb_place_detail_table table tr'))
    .find(tr => tr.querySelector('td')?.textContent?.trim() === '所在地');
  const addressCells = addressRow?.querySelectorAll('td');
  if (!name || !addressCells || addressCells.length < 2) {
    return { status: 'error' };
  }
  const address = addressCells[1]?.textContent?.trim() ?? '';
  if (!address) {
    return { status: 'no-address', name };
  }
  return { status: 'ok', name, address };
}

function cacheVenueEntry(key: string, entry: CachedVenueEntry): void {
  if (entry.status === 'error') {
    const existing = cache.get<CachedVenueEntry>(key);
    if (existing && existing.status !== 'error') return;
    cache.set(key, entry, TTL_ERROR_SECONDS);
    return;
  }
  if (entry.status === 'ok') {
    cache.set(key, entry, TTL_OK_SECONDS);
    return;
  }
  if (entry.status === 'no-address') {
    cache.set(key, entry, TTL_NO_ADDRESS_SECONDS);
    return;
  }
  cache.set(key, entry, TTL_NOT_FOUND_SECONDS);
}

async function fetchColdVenue(id: string): Promise<VenueDetailsResult> {
  const key = venueCacheKey(id);
  const acquired = await acquireVenueSlot();
  if (!acquired) {
    return toResult(id, { status: 'error' });
  }
  try {
    const allowed = await paceVenueStart();
    if (!allowed) {
      return toResult(id, { status: 'error' });
    }
    const html = await readEventernote(`https://www.eventernote.com/places/${id}`, 0);
    const parsed = parseVenuePage(html);
    cacheVenueEntry(key, parsed);
    return toResult(id, parsed);
  } catch (error) {
    const status = parseHttpStatus(error);
    if (status === 404) {
      const notFound: CachedVenueEntry = { status: 'not-found' };
      cacheVenueEntry(key, notFound);
      return toResult(id, notFound);
    }
    if (status === 429) {
      triggerRateLimitCooldown();
    }
    const failure: CachedVenueEntry = { status: 'error' };
    cacheVenueEntry(key, failure);
    return toResult(id, failure);
  } finally {
    releaseVenueSlot();
  }
}

export async function fetchVenueDetails(
  id: string,
  options: { retryErrors?: boolean } = {}
): Promise<VenueDetailsResult> {
  if (!isValidVenueId(id)) {
    throw new Error(`Invalid venue ID: ${id}`);
  }
  const key = venueCacheKey(id);
  const cached = cache.get<CachedVenueEntry>(key);
  if (cached && !(options.retryErrors && cached.status === 'error')) {
    return toResult(id, cached);
  }

  let request = pending.get(id);
  if (!request) {
    request = fetchColdVenue(id);
    pending.set(id, request);
  }
  try {
    return await request;
  } finally {
    if (pending.get(id) === request) pending.delete(id);
  }
}

export async function fetchVenueDetailsBatch(
  ids: string[],
  options: { retryErrors?: boolean } = {}
): Promise<Record<string, VenueDetailsResult>> {
  const results = await Promise.all(ids.map(id => fetchVenueDetails(id, options)));
  const places: Record<string, VenueDetailsResult> = {};
  for (const result of results) {
    places[result.id] = result;
  }
  return places;
}
