import { isUserId, parseUserInput } from './parseUserInput';

const KEY = 'eventernote-user-id';

/** Without storage, or with a full one, the page works for this visit only. */
export function readRememberedUser(): string | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved && isUserId(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function rememberUserId(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    return;
  }
}

export const userInAddress = (search: string): string | null =>
  parseUserInput(new URLSearchParams(search).get('user') ?? '') || null;

export function addressFor(href: string, id: string | null): URL {
  const url = new URL(href);
  if (id) url.searchParams.set('user', id);
  else url.searchParams.delete('user');
  return url;
}
