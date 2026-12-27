const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000, 8000];
const RATE_LIMIT_TRIES = 4;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const backOnline = () => navigator.onLine
  ? Promise.resolve()
  : new Promise<void>(resolve => window.addEventListener('online', () => resolve(), { once: true }));

/**
 * Reads an API answer. The server answers 202 while it still collects a report, so asking again
 * continues the same work: a lost connection or a proxy error never starts it over.
 */
export async function fetchJson<T>(url: string, fallbackMessage: string): Promise<T> {
  let address = url;
  let lost = 0;
  let limited = 0;
  while (true) {
    const response = await fetch(address).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (response?.status === 202) {
      lost = 0;
      address = address.replace(/([?&])refresh=1(&|$)/, '$1');
      continue;
    }
    if (response?.status === 429 && limited++ < RATE_LIMIT_TRIES) {
      await pause((Number(response.headers.get('Retry-After')) || 5) * 1000);
      continue;
    }
    if (response && result && response.ok && result.success !== false) return result as T;
    const answered = response && result;
    if (!answered && (!response || response.status >= 500) && lost < RECONNECT_DELAYS_MS.length) {
      await backOnline();
      await pause(RECONNECT_DELAYS_MS[lost++]);
      continue;
    }
    if (!response) throw new Error('Could not reach the server. Check your connection');
    const message = typeof result?.error === 'string' ? result.error : result?.error?.message;
    throw new Error(message || `${fallbackMessage} (HTTP ${response.status})`);
  }
}
