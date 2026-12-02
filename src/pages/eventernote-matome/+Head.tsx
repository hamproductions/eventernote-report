import { usePageContext } from 'vike-react/usePageContext';
import { matomeShareMeta } from '~/components/recap/matomeShareMeta';

export function Head() {
  const { urlParsed } = usePageContext();
  const meta = matomeShareMeta(urlParsed.search);
  return (
    <>
      <link rel="canonical" href={meta.url} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="イベノまとめ" />
      <meta property="og:url" content={meta.url} />
      <meta property="og:locale" content={meta.locale} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="イベノまとめ 2026" />
      <meta name="twitter:title" content={meta.title} />
      <meta name="twitter:description" content={meta.description} />
      <meta name="twitter:image" content={meta.image} />
      <meta name="twitter:image:alt" content="イベノまとめ 2026" />
    </>
  );
}
