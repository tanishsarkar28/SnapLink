const validUrl = require('valid-url');
const { query } = require('../config/database');
const redis = require('../config/redis');
const { encode } = require('../utils/base62');

const CACHE_TTL = 3600; // 1 hour in seconds

/**
 * Create a short URL
 *
 * STRATEGY: Insert → get auto-increment ID → encode to Base62 → update record
 * We use the DB ID as the source number so uniqueness is guaranteed
 * without any collision-detection loop (unlike a random string approach).
 */
async function createShortUrl(originalUrl, creatorIp) {
  if (!validUrl.isUri(originalUrl)) {
    throw Object.assign(new Error('Invalid URL. Please include http:// or https://'), { status: 400 });
  }

  // Deduplication — return the same code if this URL was already shortened
  const existing = await query(
    'SELECT short_code FROM urls WHERE original_url = $1 AND is_active = TRUE LIMIT 1',
    [originalUrl]
  );
  if (existing.rows.length > 0) return existing.rows[0].short_code;

  // 1. Insert with a temp short_code to get the auto-increment ID
  const { rows } = await query(
    `INSERT INTO urls (short_code, original_url, creator_ip)
     VALUES ('__tmp__', $1, $2) RETURNING id`,
    [originalUrl, creatorIp]
  );
  const id = rows[0].id;

  // 2. Encode the ID to Base62
  const shortCode = encode(id);

  // 3. Update the record with the real short code
  await query('UPDATE urls SET short_code = $1 WHERE id = $2', [shortCode, id]);

  // 4. Write to cache immediately (write-through on creation)
  await redis.setex(`url:${shortCode}`, CACHE_TTL, originalUrl);

  return shortCode;
}

/**
 * Resolve a short code → original URL
 *
 * CACHE-ASIDE (Lazy Loading):
 *   Read → check cache → if miss, query DB → populate cache → return
 *
 * This is the HOT PATH. Every redirect goes through here.
 * Redis serves reads in ~0.1ms vs PostgreSQL's ~5–20ms.
 * At 1000 req/s that difference saves real compute.
 */
async function resolveShortCode(shortCode) {
  // ── Layer 1: Redis cache ──────────────────────────────────────
  const cached = await redis.get(`url:${shortCode}`);
  if (cached) {
    console.log(`[Cache HIT]  ${shortCode}`);
    return cached;
  }

  // ── Layer 2: PostgreSQL (cache miss) ──────────────────────────
  console.log(`[Cache MISS] ${shortCode}`);
  const { rows } = await query(
    'SELECT original_url, expires_at, is_active FROM urls WHERE short_code = $1',
    [shortCode]
  );

  if (rows.length === 0) {
    throw Object.assign(new Error('Short URL not found'), { status: 404 });
  }

  const { original_url, expires_at, is_active } = rows[0];

  if (!is_active) {
    throw Object.assign(new Error('This short URL has been deactivated'), { status: 410 });
  }
  if (expires_at && new Date(expires_at) < new Date()) {
    throw Object.assign(new Error('This short URL has expired'), { status: 410 });
  }

  // Populate cache so next request is a hit
  await redis.setex(`url:${shortCode}`, CACHE_TTL, original_url);

  return original_url;
}

async function getAllUrls() {
  const { rows } = await query(
    `SELECT short_code, original_url, click_count, created_at
     FROM urls WHERE is_active = TRUE
     ORDER BY created_at DESC LIMIT 50`
  );
  return rows;
}

module.exports = { createShortUrl, resolveShortCode, getAllUrls };
