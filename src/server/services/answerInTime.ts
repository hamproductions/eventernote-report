export const WAIT_SECONDS = 20;

export async function answerInTime<T>(work: Promise<T>, seconds: number): Promise<{ done: true; value: T } | { done: false }> {
  work.catch(() => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work.then(value => ({ done: true as const, value })),
      new Promise<{ done: false }>(resolve => { timer = setTimeout(() => resolve({ done: false }), seconds * 1000); })
    ]);
  } finally {
    clearTimeout(timer);
  }
}
