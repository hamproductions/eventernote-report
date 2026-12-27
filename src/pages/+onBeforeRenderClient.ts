import { initializeBrowserErrors } from '~/shared/browserErrors';

const RELOADED_AT = 'eventernote-reloaded-at';

function reloadAfterRelease() {
  window.addEventListener('vite:preloadError', event => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 60_000) return;
      sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    } catch {
      return;
    }
    event.preventDefault();
    window.location.reload();
  });
}

let started = false;

export function onBeforeRenderClient() {
  initializeBrowserErrors();
  if (started) return;
  started = true;
  reloadAfterRelease();
}
