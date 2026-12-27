export const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export const backOnline = () => navigator.onLine
  ? Promise.resolve()
  : new Promise<void>(resolve => window.addEventListener('online', () => resolve(), { once: true }));
