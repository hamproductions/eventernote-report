interface Row {
  href: string;
}

export type ReadPage<T extends Row> = (limit: number, page: number) => Promise<T[]>;

export async function readBlock<T extends Row>(
  readPage: ReadPage<T>,
  start: number,
  size: number,
  total: number,
  found: Map<string, T>
) {
  const rows = new Map((await readPage(size, start / size + 1)).map(row => [row.href, row]));
  const before = found.size;
  for (const [href, row] of rows) if (!found.has(href)) found.set(href, row);
  return { missing: Math.min(size, total - start) - rows.size, added: found.size - before };
}

// Eventernote drops events missing from its own store and repeats the last rows instead,
// so the row count still looks right. A page holding only the dropped event does load it.
export async function recoverRows<T extends Row>(
  readPage: ReadPage<T>,
  start: number,
  size: number,
  total: number,
  missing: number,
  found: Map<string, T>
): Promise<void> {
  if (size === 1 || missing <= 0) return;
  const half = size / 2;
  const left = await readBlock(readPage, start, half, total, found);
  await recoverRows(readPage, start, half, total, left.missing, found);
  if (start + half >= total || missing - left.added - left.missing <= 0) return;
  const right = await readBlock(readPage, start + half, half, total, found);
  await recoverRows(readPage, start + half, half, total, right.missing, found);
}

export function blockSize(total: number): number {
  return 2 ** Math.ceil(Math.log2(Math.max(1, total)));
}
