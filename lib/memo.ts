const store = new Map<string, { until: number; value: Promise<unknown> }>();
const LIMIT = 2000;

/**
 * Shares one result between callers for `seconds`, and never returns anything older.
 * Next's own fetch cache serves stale data first, which is wrong for prices on a quiet site.
 */
export function memo<T>(key: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.until > now) return hit.value as Promise<T>;
  if (store.size >= LIMIT) {
    for (const [k, v] of store) if (v.until <= now) store.delete(k);
    if (store.size >= LIMIT) store.delete(store.keys().next().value!);
  }
  const value = load();
  store.set(key, { until: now + seconds * 1000, value });
  value.catch(() => store.get(key)?.value === value && store.delete(key));
  return value;
}
