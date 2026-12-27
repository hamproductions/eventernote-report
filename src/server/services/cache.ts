import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const namespace = process.env.EVENTERNOTE_CACHE_NAMESPACE || 'eventernote-v1';
if (!/^[a-zA-Z0-9_-]+$/.test(namespace)) throw new Error('Invalid Eventernote cache namespace');
const baseDirectory = process.env.EVENTERNOTE_CACHE_DIR
  ? resolve(process.env.EVENTERNOTE_CACHE_DIR)
  : join(process.cwd(), '.cache');
const directory = join(baseDirectory, namespace);
const maxMemoryBytes = Number(process.env.EVENTERNOTE_CACHE_MEMORY_BYTES) || 48 * 1024 * 1024;

function cachePath(key: string): string {
  return join(directory, `${createHash('sha256').update(key).digest('hex')}.json`);
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const parseEntry = (raw: string): CacheEntry<any> => JSON.parse(raw, (name, value) =>
  name === 'parsedDate' && typeof value === 'string' ? new Date(value) : value
);

class MemoryCache {
  private cache = new Map<string, CacheEntry<any>>();
  private sizes = new Map<string, number>();
  private bytes = 0;

  private remember(key: string, entry: CacheEntry<any>, size: number): void {
    this.forget(key);
    this.cache.set(key, entry);
    this.sizes.set(key, size);
    this.bytes += size;
    for (const oldest of this.cache.keys()) {
      if (this.bytes <= maxMemoryBytes || oldest === key) break;
      this.forget(oldest);
    }
  }

  private forget(key: string): void {
    this.bytes -= this.sizes.get(key) ?? 0;
    this.sizes.delete(key);
    this.cache.delete(key);
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    const entry = {
      data: value,
      expiresAt: Date.now() + ttlSeconds * 1000
    };
    const serialized = JSON.stringify(entry);
    this.remember(key, parseEntry(serialized), serialized.length);
    const targetPath = cachePath(key);
    const tempPath = `${targetPath}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    try {
      mkdirSync(directory, { recursive: true });
      writeFileSync(tempPath, serialized);
      renameSync(tempPath, targetPath);
    } catch (error) {
      try {
        unlinkSync(tempPath);
      } catch {}
      console.error('Failed to persist Eventernote cache:', error);
    }
  }

  get<T>(key: string): T | null {
    let entry = this.cache.get(key);
    if (entry) {
      this.cache.delete(key);
      this.cache.set(key, entry);
    } else {
      try {
        const raw = readFileSync(cachePath(key), 'utf8');
        entry = parseEntry(raw);
        if (entry && Number.isFinite(entry.expiresAt)) this.remember(key, entry, raw.length);
        else entry = undefined;
      } catch {
        return null;
      }
    }

    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      return null;
    }

    return entry.data as T;
  }

  delete(key: string): void {
    this.forget(key);
    try {
      unlinkSync(cachePath(key));
    } catch {}
  }

  clear(): void {
    this.cache.clear();
    this.sizes.clear();
    this.bytes = 0;
    try {
      for (const file of readdirSync(directory)) {
        if (/^[a-f0-9]{64}\.json$/.test(file)) unlinkSync(join(directory, file));
      }
    } catch {}
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.delete(key);
      }
    }
  }
}

export const cache = new MemoryCache();

// Run cleanup every 5 minutes
setInterval(() => cache.cleanup(), 5 * 60 * 1000);
