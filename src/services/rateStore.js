import { RateHit } from '../models/index.js';

/**
 * Increment a counter that lives for `windowMs` from its first hit.
 * Stored in MongoDB so limits survive restarts and are shared by every server instance.
 */
export async function bump(key, windowMs) {
  const now = new Date();
  const active = await RateHit.findOneAndUpdate({ key, resetAt: { $gt: now } }, { $inc: { hits: 1 } }, { returnDocument:'after' });
  if (active) return { totalHits: active.hits, resetTime: active.resetAt };
  const resetAt = new Date(now.getTime() + windowMs);
  try {
    // No live window: start a fresh one (replaces an expired row that the TTL cleaner has not removed yet).
    const fresh = await RateHit.findOneAndUpdate({ key }, { $set: { hits: 1, resetAt } }, { returnDocument:'after', upsert: true });
    return { totalHits: fresh.hits, resetTime: fresh.resetAt };
  } catch (error) {
    if (error.code !== 11000) throw error;
    // Another request created the row at the same moment: count this hit on it.
    const raced = await RateHit.findOneAndUpdate({ key }, { $inc: { hits: 1 } }, { returnDocument:'after' });
    if (raced) return { totalHits: raced.hits, resetTime: raced.resetAt };
    throw error;
  }
}

export async function peek(key) {
  const row = await RateHit.findOne({ key, resetAt: { $gt: new Date() } }).lean();
  return row ? row.hits : 0;
}

export const clear = (key) => RateHit.deleteOne({ key });

/** express-rate-limit store. Create one instance per limiter (the library refuses shared instances). */
export class MongoRateStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.windowMs = 60 * 1000;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  key(clientKey) {
    return `${this.prefix}:${clientKey}`;
  }

  increment(clientKey) {
    return bump(this.key(clientKey), this.windowMs);
  }

  async decrement(clientKey) {
    await RateHit.updateOne({ key: this.key(clientKey), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(clientKey) {
    await RateHit.deleteOne({ key: this.key(clientKey) });
  }
}
