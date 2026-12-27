import { useEffect, useRef, useState } from 'react';

export function useInView<T extends HTMLElement>(margin = '300px') {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (seen || !ref.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setSeen(true);
    }, { rootMargin: `${margin} 0px` });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen, margin]);

  return { ref, seen };
}
