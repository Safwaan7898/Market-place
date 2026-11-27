import Redis from 'ioredis';
import { config } from './env';

// In-memory fallback map when Redis server is offline
const memoryCache = new Map<string, { value: string; expiresAt?: number }>();

class ResilientRedisClient {
  private client: Redis | null = null;
  private isConnected = false;

  constructor() {
    try {
      this.client = new Redis(config.redis.url, {
        maxRetriesPerRequest: 1,
        retryStrategy: () => null, // Do not spam retries if offline
        lazyConnect: true,
      });

      this.client.connect().then(() => {
        this.isConnected = true;
        console.log('✅ Redis connected successfully');
      }).catch(() => {
        this.isConnected = false;
        console.warn('⚠️ Redis offline. Using high-speed in-memory cache fallback.');
      });

      this.client.on('error', () => {
        this.isConnected = false;
      });
    } catch {
      this.isConnected = false;
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.get(key);
      } catch {
        // Fall back to memory
      }
    }
    const item = memoryCache.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      memoryCache.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, mode?: string, duration?: number): Promise<'OK' | null> {
    if (this.isConnected && this.client) {
      try {
        if (mode === 'EX' && duration) {
          await this.client.set(key, value, 'EX', duration);
        } else {
          await this.client.set(key, value);
        }
        return 'OK';
      } catch {
        // Fall back to memory
      }
    }
    const expiresAt = (mode === 'EX' && duration) ? Date.now() + duration * 1000 : undefined;
    memoryCache.set(key, { value, expiresAt });
    return 'OK';
  }

  async del(key: string): Promise<number> {
    if (this.isConnected && this.client) {
      try {
        return await this.client.del(key);
      } catch {
        // Fall back to memory
      }
    }
    const existed = memoryCache.has(key);
    memoryCache.delete(key);
    return existed ? 1 : 0;
  }

  async hget(hashKey: string, field: string): Promise<string | null> {
    const raw = await this.get(`${hashKey}:${field}`);
    return raw;
  }

  async hset(hashKey: string, field: string, value: string): Promise<number> {
    await this.set(`${hashKey}:${field}`, value);
    return 1;
  }

  async hdel(hashKey: string, field: string): Promise<number> {
    return await this.del(`${hashKey}:${field}`);
  }

  async hgetall(hashKey: string): Promise<Record<string, string>> {
    const prefix = `${hashKey}:`;
    const result: Record<string, string> = {};
    for (const [k, v] of memoryCache.entries()) {
      if (k.startsWith(prefix)) {
        if (!v.expiresAt || Date.now() <= v.expiresAt) {
          result[k.substring(prefix.length)] = v.value;
        }
      }
    }
    return result;
  }
}

export const redis = new ResilientRedisClient();
