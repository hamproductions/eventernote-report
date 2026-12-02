type GoogleTag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: IArguments[];
    gtag?: GoogleTag;
  }
}

const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim();
let initialized = false;
let previousLocation = '';

const pageLocation = (value: string) => {
  const url = new URL(value, window.location.origin);
  const path = url.origin === window.location.origin && url.pathname === '/eventernote-matome' ? url.pathname : '/';
  return `${url.origin}${path}`;
};

export function trackPageView(value: string) {
  if (!import.meta.env.PROD) return;
  if (!measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return;
  if (navigator.doNotTrack === '1' || window[`ga-disable-${measurementId}` as keyof Window] === true) return;

  const location = pageLocation(value);
  if (location === previousLocation) return;

  if (!initialized) {
    window.dataLayer ??= [];
    window.gtag ??= function () { window.dataLayer!.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      send_page_view: false,
      page_location: location,
      page_referrer: document.referrer ? pageLocation(document.referrer) : '',
      page_title: 'Eventernote Report',
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(script);
    initialized = true;
  }

  const title = new URL(location).pathname === '/eventernote-matome' ? 'イベノまとめ' : 'Eventernote Report';
  window.gtag!('set', { page_location: location, page_title: title });
  window.gtag!('event', 'page_view', {
    send_to: measurementId,
    page_location: location,
    page_title: title,
    page_referrer: previousLocation || (document.referrer ? pageLocation(document.referrer) : '')
  });
  previousLocation = location;
}
