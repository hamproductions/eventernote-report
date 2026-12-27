import { lazy, type ComponentType } from 'react';
import { backOnline, pause } from './connection';

const RETRY_DELAYS_MS = [500, 1500, 4000];
const RELOADED_AT = 'eventernote-reloaded-at';
const loaders: (() => Promise<unknown>)[] = [];

// The files of an older release are gone after an update, so the page has to be loaded anew, once.
function reloadOnce(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 60_000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** A part of the page that loads its code when needed and survives a lost connection. */
export function lazyPart<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  loaders.push(load);
  return lazy(async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        return { default: await load() };
      } catch (error) {
        await backOnline();
        if (attempt < RETRY_DELAYS_MS.length) await pause(RETRY_DELAYS_MS[attempt]);
        else if (reloadOnce()) await new Promise(() => {});
        else throw error;
      }
    }
  });
}

export function fetchPartsEarly() {
  for (const load of loaders) load().catch(() => {});
}
