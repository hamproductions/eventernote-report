import { Suspense, type ReactNode } from 'react';
import { Box } from 'styled-system/jsx';
import { useInView } from '~/hooks/useInView';

/** Builds a heavy part of the page only once the visitor gets close to it. */
export function WhenNear({ minH, children }: { minH: string; children: ReactNode }) {
  const { ref, seen } = useInView<HTMLDivElement>('600px');
  return (
    <Box ref={ref} display="flex" flexDirection="column" gap="6" style={{ minHeight: seen ? undefined : minH }}>
      {seen && <Suspense fallback={<div style={{ minHeight: minH }} />}>{children}</Suspense>}
    </Box>
  );
}
