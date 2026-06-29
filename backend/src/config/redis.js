const Redis = require('ioredis');

/**
 * Redis client — ioredis
 *
 * ioredis vs redis (official npm):
 * - ioredis auto-reconnects by default (critical for prod)
 * - ioredis has a cleaner promise API
 * - ioredis supports cluster mode out of the box
 *
 * lazyConnect: true → don't connect until the first command.
 * This lets the server start even if Redis isn't ready yet.
 */
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  retryStrategy(times) {
    if (times > 5) {
      console.error('Redis: too many reconnect attempts — giving up');
      return null; // stop retrying
    }
    return Math.min(times * 100, 3000); // exponential backoff up to 3s
  },
});

redis.on('connect', () => console.log('✅ Redis connected'));
redis.on('error', (err) => console.error('Redis error:', err.message));

module.exports = redis;
