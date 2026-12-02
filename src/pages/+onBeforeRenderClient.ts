import { initializeBrowserErrors } from '~/shared/browserErrors';

export function onBeforeRenderClient() {
  initializeBrowserErrors();
}
