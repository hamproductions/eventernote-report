import { useState } from 'react';

/** True from the first opening on, so a drawer loads late but keeps its state after closing. */
export function useOpened(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}
