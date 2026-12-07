import 'server-only';

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export interface RateLimiter {
  check(key: string, rule: RateLimitRule): Promise<{ allowed: boolean; retryAfterSeconds: number }>;
}

// ponytail: in-memory sliding window per instance; swap to Upstash Redis adapter when multi-instance burst limiting is required.
class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, number[]>();

  async check(key: string, rule: RateLimitRule) {
    const now = Date.now();
    const cutoff = now - rule.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= rule.limit) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + rule.windowMs - now) / 1000));
      this.buckets.set(key, timestamps);
      return { allowed: false, retryAfterSeconds };
    }

    timestamps.push(now);
    this.buckets.set(key, timestamps);
    if (this.buckets.size > 5000) {
      for (const [k, list] of this.buckets) {
        if ((list[list.length - 1] ?? 0) <= cutoff) this.buckets.delete(k);
      }
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

export const rateLimiter: RateLimiter = new InMemoryRateLimiter();
