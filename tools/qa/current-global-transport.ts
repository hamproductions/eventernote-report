const nativeFetch = globalThis.fetch.bind(globalThis);
const fixture = process.env.QA_FIXTURE_ORIGIN;
if (!fixture) throw new Error('Missing fixture origin');

globalThis.fetch = ((input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === 'www.eventernote.com' || url.hostname === 'eventernote.com') {
    return nativeFetch(new URL(url.pathname + url.search, fixture), init);
  }
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return nativeFetch(input, init);
  throw new Error('External request blocked');
}) as typeof fetch;
