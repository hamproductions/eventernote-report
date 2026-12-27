import * as Sentry from '@sentry/browser';
import { isOwnError, sanitizeErrorEvent } from './errorReporting';

let initialized = false;

export function initializeBrowserErrors() {
  if (initialized || !import.meta.env.PROD || !import.meta.env.VITE_ERROR_DSN) return;
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  initialized = true;
  Sentry.init({
    dsn: import.meta.env.VITE_ERROR_DSN,
    environment: 'production',
    release: import.meta.env.VITE_APP_RELEASE,
    initialScope: { tags: { app: 'eventernote-report', surface: 'browser' } },
    autoSessionTracking: false,
    sendDefaultPii: false,
    defaultIntegrations: false,
    integrations: [Sentry.globalHandlersIntegration(), Sentry.browserApiErrorsIntegration(), Sentry.dedupeIntegration()],
    beforeSend: event => isOwnError(event) ? sanitizeErrorEvent(event) : null
  });

  window.addEventListener('message', event => {
    const frame = document.querySelector<HTMLIFrameElement>('iframe[title="イベノまとめ 2026"]');
    if (event.origin !== location.origin || event.source !== frame?.contentWindow || event.data?.type !== 'matome:error') return;
    if (typeof event.data.message !== 'string') return;
    const error = new Error(event.data.message.slice(0, 4096));
    if (typeof event.data.name === 'string') error.name = event.data.name.slice(0, 128);
    if (typeof event.data.stack === 'string') error.stack = event.data.stack.slice(0, 16000);
    Sentry.captureException(error, { tags: { surface: 'story' } });
  });
}
