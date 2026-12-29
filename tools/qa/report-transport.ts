const nativeFetch = globalThis.fetch.bind(globalThis);
const fixture = new URL(process.env.QA_FIXTURE_ORIGIN!);
if (fixture.hostname !== '127.0.0.1') throw new Error('Expected a loopback fixture');

const NativeDate = Date;
const offset = NativeDate.parse(process.env.QA_NOW!) - NativeDate.now();
globalThis.Date = class extends NativeDate {
  constructor(...args: any[]) {
    if (args.length) super(...args);
    else super(NativeDate.now() + offset);
  }
  static now() { return NativeDate.now() + offset; }
} as DateConstructor;

globalThis.fetch = ((input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin === 'https://www.eventernote.com') {
    return nativeFetch(new URL(url.pathname + url.search, fixture), init);
  }
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return nativeFetch(input, init);
  throw new Error('External request blocked');
}) as typeof fetch;
