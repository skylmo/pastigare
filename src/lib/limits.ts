// Single PM2 instance: bounded in-memory limiter; no Redis needed.
const buckets = new Map<string, { count: number; until: number }>();
export function limit(key: string, max = 60) {
  const now = Date.now();
  if (buckets.size > 5000)
    for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
  const old = buckets.get(key);
  if (!old || old.until < now) {
    buckets.set(key, { count: 1, until: now + 60000 });
    return;
  }
  if (++old.count > max)
    throw new Error("Troppi tentativi. Riprova tra un minuto.");
}
