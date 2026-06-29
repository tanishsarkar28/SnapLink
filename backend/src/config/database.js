const { Pool } = require('pg');

/**
 * PostgreSQL connection pool
 *
 * WHY A POOL?
 * Creating a new TCP connection to Postgres on every request takes ~20ms.
 * A pool keeps N connections open and reuses them — effectively free after the first request.
 * max: 20 means we can handle 20 concurrent DB operations before queuing.
 * Postgres default connection limit is 100; pooling keeps us well within that.
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Thin wrapper so callers don't need to manage pool.connect() / client.release().
 * Usage: const { rows } = await query('SELECT ...', [param1, param2])
 */
async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  if (duration > 100) {
    // Log slow queries to catch performance issues early
    console.warn(`Slow query detected (${duration}ms): ${text.slice(0, 80)}`);
  }
  return res;
}

module.exports = { query, pool };
