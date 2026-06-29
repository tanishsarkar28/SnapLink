const redis = require('../config/redis');

/**
 * Rate Limiter — Redis INCR + EXPIRE pattern
 *
 * ALGORITHM (Fixed Window Counter):
 * 1. INCR a key like `rate_limit:192.168.1.1`
 * 2. On the first request (count === 1), set an EXPIRE for the window
 * 3. If count exceeds the limit, reject with 429
 *
 * WHY REDIS FOR THIS?
 * - Atomic INCR — no race conditions possible
 * - In-memory — microsecond latency
 * - TTL built-in — the window auto-resets with no cron job
 *
 * INTERVIEW FOLLOW-UP — Sliding Window Log:
 * The fixed window has an edge case: a user could make 10 requests at
 * 00:59 and 10 more at 01:01, effectively 20 in 2 seconds.
 * A sliding window log (sorted set of timestamps) fixes this at the
 * cost of more memory. Fixed window is usually acceptable in practice.
 */
function rateLimiter({ maxRequests = 10, windowSeconds = 60 } = {}) {
  return async (req, res, next) => {
    // Prefer X-Forwarded-For if behind a proxy/load balancer
    const ip = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
    const key = `rate_limit:${ip}`;

    try {
      const requests = await redis.incr(key);

      if (requests === 1) {
        // First request in the window — start the expiry clock
        await redis.expire(key, windowSeconds);
      }

      const ttl = await redis.ttl(key);

      // Expose rate limit info in headers (good practice, used by GitHub API etc.)
      res.set({
        'X-RateLimit-Limit': maxRequests,
        'X-RateLimit-Remaining': Math.max(0, maxRequests - requests),
        'X-RateLimit-Reset': ttl,
      });

      if (requests > maxRequests) {
        return res.status(429).json({
          error: 'Rate limit exceeded. Slow down!',
          retryAfter: ttl,
        });
      }

      next();
    } catch (err) {
      // Fail OPEN — if Redis is down, don't block users.
      // In a stricter system you'd fail closed here.
      console.error('Rate limiter Redis error:', err.message);
      next();
    }
  };
}

module.exports = rateLimiter;
