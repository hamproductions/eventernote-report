const MAX_ACTIVE = 4;
const MIN_GAP_MS = 125;
const MAX_WAITING = 256;
const MAX_QUEUE_MS = 60_000;
const REQUEST_MS = 12_000;
const LARGE_LIST_MS = 40_000;
const RETRY_DELAYS_MS = [1000, 4000];
const FAILURES_BEFORE_PAUSE = 4;
const SHORT_PAUSE_MS = 3000;
const REFUSED_PAUSE_MS = 10_000;
const PAUSE_MS = 20_000;
const waiting: { priority: number; resolve: () => void; reject: (error: Error) => void }[] = [];
const pending = new Map<string, Promise<string>>();
let active = 0;
let nextSlot = 0;
let failuresInRow = 0;
let resumeAt = 0;
let pausedUntil = 0;
let running = new AbortController();

class NotRetryable extends Error {}

export class TooBusy extends Error {}

export class MissingPage extends NotRetryable {}

const pauseError = () => new NotRetryable('Eventernote is not answering right now; retry later');

async function pace() {
  const now = Date.now();
  const start = Math.max(now, nextSlot, resumeAt);
  const wait = start - now;
  nextSlot = start + MIN_GAP_MS;
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
}

export async function readEventernote(url: string, priority = 0): Promise<string> {
  let request = pending.get(url);
  if (!request) {
    request = readWithRetries(url, priority);
    pending.set(url, request);
  }
  try {
    return await request;
  } finally {
    if (pending.get(url) === request) pending.delete(url);
  }
}

async function readWithRetries(url: string, priority: number): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await read(url, priority);
    } catch (error) {
      if (error instanceof NotRetryable || attempt >= RETRY_DELAYS_MS.length || Date.now() < pausedUntil) throw error;
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
    }
  }
}

function noteFailure(refused = false) {
  if (Date.now() < pausedUntil) return;
  failuresInRow++;
  if (failuresInRow < 2 * FAILURES_BEFORE_PAUSE) {
    if (refused) resumeAt = Date.now() + REFUSED_PAUSE_MS;
    else if (failuresInRow === FAILURES_BEFORE_PAUSE) resumeAt = Math.max(resumeAt, Date.now() + SHORT_PAUSE_MS);
    return;
  }
  failuresInRow = 0;
  pausedUntil = Date.now() + PAUSE_MS;
  for (const request of waiting.splice(0)) request.reject(pauseError());
  running.abort();
  running = new AbortController();
}

function waitForTurn(priority: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (waiting.length >= MAX_WAITING) {
      reject(new NotRetryable('Eventernote request queue is full; retry later'));
      return;
    }
    const timeout = setTimeout(() => {
      const index = waiting.indexOf(request);
      if (index >= 0) waiting.splice(index, 1);
      reject(new NotRetryable('Eventernote request queue timed out; retry later'));
    }, MAX_QUEUE_MS);
    const request = {
      priority,
      resolve: () => { clearTimeout(timeout); resolve(); },
      reject: (error: Error) => { clearTimeout(timeout); reject(error); }
    };
    const index = waiting.findIndex(item => item.priority < priority);
    if (index < 0) waiting.push(request);
    else waiting.splice(index, 0, request);
  });
}

async function read(url: string, priority: number): Promise<string> {
  if (Date.now() < pausedUntil) throw pauseError();
  if (active >= MAX_ACTIVE) await waitForTurn(priority);
  else active++;
  try {
    await pace();
    if (Date.now() < pausedUntil) throw pauseError();
    let response: Response;
    let body: string;
    try {
      response = await fetch(url, {
        signal: AbortSignal.any([running.signal, AbortSignal.timeout(/limit=\d{4,}/.test(url) ? LARGE_LIST_MS : REQUEST_MS)]),
        headers: { 'User-Agent': 'eventernote-report (personal attendance stats; cached, rate-limited)' }
      });
      body = await response.text();
    } catch (error) {
      noteFailure();
      throw error;
    }
    if (response.ok) {
      failuresInRow = 0;
      return body;
    }
    const message = `Eventernote returned HTTP ${response.status}`;
    if (response.status === 404) throw new MissingPage(message);
    if (response.status !== 429 && response.status < 500) throw new NotRetryable(message);
    noteFailure(response.status === 429);
    throw new Error(message);
  } finally {
    const next = waiting.shift();
    if (next) next.resolve();
    else active--;
  }
}
