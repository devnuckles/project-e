import { Injectable } from "@nestjs/common";
import type { RateLimiter, RateLimitPolicy } from "../domain/ports/rate-limiter";

interface Bucket {
  count: number;
  windowStartedAt: number;
}

/**
 * Fixed-window counter held in process memory. Correct for a single API
 * instance, which is exactly what the project's low-cost single-VPS
 * posture (docs/TRD.md) runs today; revisit with a Redis-backed
 * implementation (REDIS_URL is already provisioned) before running more
 * than one API instance, since counters would no longer be shared.
 */
@Injectable()
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  async consume(key: string, policy: RateLimitPolicy, now: Date): Promise<boolean> {
    const nowMs = now.getTime();
    const existing = this.buckets.get(key);
    const windowMs = policy.windowSeconds * 1000;

    if (!existing || nowMs - existing.windowStartedAt >= windowMs) {
      this.buckets.set(key, { count: 1, windowStartedAt: nowMs });
      return true;
    }

    if (existing.count >= policy.max) {
      return false;
    }

    existing.count += 1;
    return true;
  }

  async reset(key: string): Promise<void> {
    this.buckets.delete(key);
  }
}
