const reportViewerError = value => {
  const message = value instanceof Error ? value.message : typeof value === 'string' ? value : 'Unhandled story rejection';
  window.parent.postMessage({
    type: 'matome:error',
    name: value instanceof Error ? value.name.slice(0, 128) : 'Error',
    message: message.slice(0, 4096),
    stack: value instanceof Error ? value.stack?.slice(0, 16000) : undefined
  }, location.origin);
};
window.addEventListener('error', event => reportViewerError(event.error ?? event.message));
window.addEventListener('unhandledrejection', event => reportViewerError(event.reason));
