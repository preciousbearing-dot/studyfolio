import type { ChatResponse } from '../types.ts';

interface Entry {
  value: ChatResponse;
  expiresAt: number;
}

/** Small in-memory LRU+TTL cache. A cache hit costs no provider quota at all. */
export class ResponseCache {
  private readonly entries = new Map<string, Entry>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: { maxEntries?: number; ttlMs?: number; now?: () => number } = {}) {
    this.maxEntries = options.maxEntries ?? 500;
    this.ttlMs = options.ttlMs ?? 10 * 60_000;
    this.now = options.now ?? Date.now;
  }

  /** Entries whose key is larger than this are not cached (keeps memory bounded without hashing). */
  private static readonly MAX_KEY_CHARS = 40_000;

  /** The key is the request itself, so two different requests can never collide. */
  static key(parts: unknown): string {
    return JSON.stringify(parts);
  }

  get(key: string): ChatResponse | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return structuredClone(entry.value);
  }

  set(key: string, value: ChatResponse): void {
    if (key.length > ResponseCache.MAX_KEY_CHARS) return;
    this.entries.set(key, { value: structuredClone(value), expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}
