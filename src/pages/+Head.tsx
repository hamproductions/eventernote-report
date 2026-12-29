/** Runs before the page is drawn, also where storage is full or switched off. */
export const colorModeScript = `(() => {
  let saved = null;
  try { saved = localStorage.getItem('color-mode'); } catch {}
  const isDark = saved === null ? window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches : saved === '"dark"';
  document.documentElement.classList.add(isDark ? 'dark' : 'light');
  if (saved === null && isDark) try { localStorage.setItem('color-mode', '"dark"'); } catch {}
})()`;

export function Head() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=BIZ+UDGothic:wght@400;700&display=swap" />
      <script dangerouslySetInnerHTML={{ __html: colorModeScript }} />
    </>
  );
}
