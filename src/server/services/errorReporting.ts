import * as Sentry from '@sentry/bun';
import { MissingPage, TooBusy } from '../crawlers/readEventernote';
import { sanitizeErrorEvent } from '../../shared/errorReporting';

const enabled = process.env.NODE_ENV === 'production' && Boolean(process.env.SENTRY_DSN) && process.env.DO_NOT_TRACK !== '1';

if (enabled) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: 'production',
    release: process.env.APP_RELEASE ? `eventernote-report@${process.env.APP_RELEASE}` : undefined,
    initialScope: { tags: { app: 'eventernote-report', surface: 'server' } },
    autoSessionTracking: false,
    sendDefaultPii: false,
    defaultIntegrations: false,
    integrations: [Sentry.onUncaughtExceptionIntegration(), Sentry.onUnhandledRejectionIntegration()],
    beforeSend: sanitizeErrorEvent
  });
}

export function reportServerError(error: unknown, operation: string) {
  if (!enabled || error instanceof MissingPage || error instanceof TooBusy) return;
  Sentry.captureException(error, { tags: { operation } });
}
