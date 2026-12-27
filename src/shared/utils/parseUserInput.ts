export function parseUserInput(value: string) {
  const text = value.normalize('NFKC').trim();
  return text.match(/eventernote\.com\/users\/([^/?#\s]+)/)?.[1]
    ?? text.match(/[?&]user=([^&#\s]+)/)?.[1]
    ?? text.replace(/^@/, '');
}

export const isUserId = (value: string) => /^[A-Za-z0-9_-]+$/.test(value);
