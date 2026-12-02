import type { ErrorEvent } from '@sentry/browser';

const cleanText = (value: string) => value
  .replace(/https?:\/\/[^\s<>"')]+/g, text => {
    try {
      const url = new URL(text);
      url.username = ''; url.password = ''; url.search = ''; url.hash = '';
      url.pathname = url.pathname.replace(/\/(users?|user-profile|registrations)\/[^/]+/g, '/$1/[redacted]');
      return url.href;
    } catch { return '[url]'; }
  })
  .replace(/\b(?:Bearer\s+)[\w.-]+/gi, 'Bearer [redacted]')
  .slice(0, 4096);

export function sanitizeErrorEvent(event: ErrorEvent): ErrorEvent {
  return {
    ...event,
    user: undefined,
    request: undefined,
    extra: undefined,
    breadcrumbs: [],
    transaction: undefined,
    message: event.message ? cleanText(event.message) : undefined,
    exception: event.exception ? {
      ...event.exception,
      values: event.exception.values?.map(value => ({
        ...value,
        value: value.value ? cleanText(value.value) : undefined,
        stacktrace: value.stacktrace ? {
          ...value.stacktrace,
          frames: value.stacktrace.frames?.map(frame => ({
            ...frame,
            filename: frame.filename ? cleanText(frame.filename) : undefined,
            abs_path: frame.abs_path ? cleanText(frame.abs_path) : undefined,
            vars: undefined,
            pre_context: undefined,
            context_line: undefined,
            post_context: undefined
          }))
        } : undefined
      }))
    } : undefined
  };
}
