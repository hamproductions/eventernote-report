const MATOME_ORIGIN = 'https://eventernote-report.ham-san.net';

export function matomeShareMeta(search: Record<string, string | undefined>) {
  const english = search.lang === 'en';
  const user = search.user?.trim().slice(0, 64);
  const title = `${user ? `${user} · ` : ''}イベノまとめ 2026`;
  const description = english
    ? 'Your year of events on Eventernote.'
    : 'Eventernoteの参加イベントから、今年の記録をまとめます。';
  const url = new URL('/eventernote-matome', MATOME_ORIGIN);
  for (const key of ['user', 'lang', 'theme', 'favorites', 'excluded']) {
    if (search[key]) url.searchParams.set(key, search[key]);
  }
  return { title, description, url: url.href, image: `${MATOME_ORIGIN}/eventernote-matome-og.png`, locale: english ? 'en_US' : 'ja_JP' };
}
