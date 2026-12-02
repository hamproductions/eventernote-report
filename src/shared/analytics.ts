type GoogleTag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: (IArguments | Record<string, unknown>)[];
    gtag?: GoogleTag;
  }
}

const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim();
const tagManagerId = import.meta.env.VITE_GTM_CONTAINER_ID?.trim();
let initialized = false;
let previousLocation = '';

const pageLocation = (value: string) => {
  const url = new URL(value, window.location.origin);
  const path = url.origin === window.location.origin && url.pathname === '/eventernote-matome' ? url.pathname : '/';
  return `${url.origin}${path}`;
};

export function trackPageView(value: string) {
  if (!import.meta.env.PROD) return;
  if (tagManagerId ? !/^GTM-[A-Z0-9]+$/.test(tagManagerId) : !measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return;
  if (navigator.doNotTrack === '1' || window[`ga-disable-${measurementId}` as keyof Window] === true) return;

  const location = pageLocation(value);
  if (location === previousLocation) return;
  const title = new URL(location).pathname === '/eventernote-matome' ? 'イベノまとめ' : 'Eventernote Report';
  const parameters = {
    page_location: location,
    page_title: title,
    page_referrer: previousLocation || (document.referrer ? pageLocation(document.referrer) : '')
  };

  if (!initialized) {
    window.dataLayer ??= [];
    window.gtag ??= function () { window.dataLayer!.push(arguments); };
    window.gtag('js', new Date());
    const settings = {
      ...parameters,
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    };
    const script = document.createElement('script');
    script.async = true;
    if (tagManagerId) {
      window.gtag('set', settings);
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      script.src = `https://www.googletagmanager.com/gtm.js?id=${tagManagerId}`;
    } else {
      window.gtag('config', measurementId, { send_page_view: false, ...settings });
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    }
    document.head.append(script);
    initialized = true;
  }

  window.gtag!('set', parameters);
  if (!tagManagerId) window.gtag!('event', 'page_view', { send_to: measurementId, ...parameters });
  previousLocation = location;
}
