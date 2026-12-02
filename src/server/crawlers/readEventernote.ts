const MAX_ACTIVE = 4;
const MIN_GAP_MS = 125;
const MAX_WAITING = 64;
const MAX_QUEUE_MS = 15000;
const waiting: { priority: number; resolve: () => void }[] = [];
const pending = new Map<string, Promise<string>>();
let active = 0;
let nextSlot = 0;

async function pace() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + MIN_GAP_MS;
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
}

export async function readEventernote(url: string, priority = 0): Promise<string> {
  let request = pending.get(url);
  if (!request) {
    request = read(url, priority);
    pending.set(url, request);
  }
  try {
    return await request;
  } finally {
    if (pending.get(url) === request) pending.delete(url);
  }
}

async function read(url: string, priority: number): Promise<string> {
  if (active >= MAX_ACTIVE) await new Promise<void>((resolve, reject) => {
    if (waiting.length >= MAX_WAITING) {
      reject(new Error('Eventernote request queue is full; retry later'));
      return;
    }
    const timeout = setTimeout(() => {
      const index = waiting.indexOf(request);
      if (index >= 0) waiting.splice(index, 1);
      reject(new Error('Eventernote request queue timed out; retry later'));
    }, MAX_QUEUE_MS);
    const request = { priority, resolve: () => { clearTimeout(timeout); resolve(); } };
    const index = waiting.findIndex(item => item.priority < priority);
    if (index < 0) waiting.push(request);
    else waiting.splice(index, 0, request);
  });
  else active++;
  try {
    await pace();
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'eventernote-report (personal attendance stats; cached, rate-limited)' }
    });
    if (!response.ok) throw new Error(`Eventernote returned HTTP ${response.status}`);
    return await response.text();
  } finally {
    const next = waiting.shift();
    if (next) next.resolve();
    else active--;
  }
}
