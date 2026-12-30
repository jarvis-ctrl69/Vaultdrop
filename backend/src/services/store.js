import Redis from 'ioredis';

/**
 * In-memory TTL store used for unit tests or Redis-less local runs.
 */
export function createMemoryStore() {
  const entries = new Map();

  function purgeIfExpired(key) {
    const item = entries.get(key);
    if (!item) return null;
    if (item.expiresAt !== null && Date.now() >= item.expiresAt) {
      entries.delete(key);
      return null;
    }
    return item;
  }

  return {
    kind: 'memory',
    async setJson(key, value, ttlSec = null) {
      const expiresAt = ttlSec ? Date.now() + ttlSec * 1000 : null;
      entries.set(key, { raw: JSON.stringify(value), expiresAt });
    },
    async getJson(key) {
      const item = purgeIfExpired(key);
      return item ? JSON.parse(item.raw) : null;
    },
    async del(key) {
      return entries.delete(key) ? 1 : 0;
    },
    async ttl(key) {
      const item = purgeIfExpired(key);
      if (!item) return -2;
      if (item.expiresAt === null) return -1;
      return Math.max(0, Math.ceil((item.expiresAt - Date.now()) / 1000));
    },
    async incrWithTtl(key, ttlSec) {
      const item = purgeIfExpired(key);
      const next = (item ? Number(item.raw) : 0) + 1;
      const expiresAt = item ? item.expiresAt : Date.now() + ttlSec * 1000;
      entries.set(key, { raw: String(next), expiresAt });
      return next;
    },
    async listKeys(prefix) {
      const keys = [];
      for (const key of entries.keys()) {
        if (key.startsWith(prefix) && purgeIfExpired(key)) {
          keys.push(key);
        }
      }
      return keys;
    },
    async ping() {
      return 'PONG';
    },
    async quit() {
      entries.clear();
    },
  };
}

/**
 * Redis-backed store shared across multiple Kubernetes API pods.
 */
export function createRedisStore(redisUrl) {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  client.on('error', (err) => {
    process.stderr.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        app: 'vaultdrop-api',
        level: 'ERROR',
        event: 'redis_connection_error',
        severity: 'HIGH',
        message: err.message,
      })}\n`
    );
  });

  return {
    kind: 'redis',
    async setJson(key, value, ttlSec = null) {
      const serialized = JSON.stringify(value);
      if (ttlSec) {
        await client.set(key, serialized, 'EX', ttlSec);
      } else {
        await client.set(key, serialized);
      }
    },
    async getJson(key) {
      const raw = await client.get(key);
      return raw ? JSON.parse(raw) : null;
    },
    async del(key) {
      return client.del(key);
    },
    async ttl(key) {
      return client.ttl(key);
    },
    async incrWithTtl(key, ttlSec) {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, ttlSec);
      }
      return count;
    },
    async listKeys(prefix) {
      const keys = [];
      let cursor = '0';
      do {
        const [nextCursor, batch] = await client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100
        );
        cursor = nextCursor;
        keys.push(...batch);
      } while (cursor !== '0');
      return keys;
    },
    async ping() {
      return client.ping();
    },
    async quit() {
      await client.quit();
    },
  };
}
