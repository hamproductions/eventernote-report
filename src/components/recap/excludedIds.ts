/** The events left out of a recap: from a shared link, which needs no storage, or else as they were left out on this device. */
export function readExcludedIds(userId: string, year: number, search: string): string[] {
  const params = new URLSearchParams(search);
  const shared = params.get('user') === userId ? params.get('excluded') : null;
  if (shared !== null) return shared.split(',').filter(id => /^\d+$/.test(id)).slice(0, 100);
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(`recap-excluded:${year}:${userId}`) ?? '[]');
    return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
