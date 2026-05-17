import { get, set } from 'idb-keyval';

const CACHE_VERSION = 1;

interface CacheEntry<T> {
  version: number;
  timestamp: number;
  data: T;
}

export async function getCached<T>(key: string): Promise<T | null> {
  try {
    const entry = await get<CacheEntry<T>>(key);
    if (!entry || entry.version !== CACHE_VERSION) return null;
    return entry.data;
  } catch {
    return null;
  }
}

export async function setCache<T>(key: string, data: T): Promise<void> {
  try {
    const entry: CacheEntry<T> = {
      version: CACHE_VERSION,
      timestamp: Date.now(),
      data,
    };
    await set(key, entry);
  } catch {
    // Silently fail — cache is best-effort
  }
}
