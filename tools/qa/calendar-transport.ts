const originalFetch = globalThis.fetch;
globalThis.fetch = ((input: string | URL | Request, options?: RequestInit) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.origin !== 'https://www.eventernote.com') throw new Error('External requests are disabled in the isolated verification runtime');
  return originalFetch(new URL(url.pathname + url.search, process.env.QA_UPSTREAM), options);
}) as typeof fetch;
