import { useEffect } from 'react';
import { usePageContext } from 'vike-react/usePageContext';
import { trackPageView } from '~/shared/analytics';

export function Analytics() {
  const { urlOriginal } = usePageContext();

  useEffect(() => {
    trackPageView(urlOriginal);
  }, [urlOriginal]);

  return null;
}
