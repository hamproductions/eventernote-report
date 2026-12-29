import { isUserId } from './parseUserInput';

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
