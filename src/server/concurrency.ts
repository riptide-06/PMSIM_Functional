/**
 * Run `fn` over `items` with at most `limit` in flight at once. Preserves
 * input order in the results. Used by the calibration and self-play harnesses
 * to grade independent transcripts concurrently instead of one at a time —
 * the passes are API-bound, so this is a 3-4x wall-clock win.
 */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}
