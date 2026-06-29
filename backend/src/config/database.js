const { Pool } = require('pg');

/**
 * PostgreSQL connection pool
 *
 * WHY INDIVIDUAL PARAMS OVER DATABASE_URL?
 * Special characters in passwords (&, !, ?, $) break URL parsers even when
 * percent-encoded. Passing each param separately avoids all URL encoding issues.
 *
 * WHY A POOL?
 * Creating a new TCP connection to Postgres on every request takes ~20ms.
 * A pool keeps N connections open and reuses them — effectively free after the first.
 * max: 20 means we can handle 20 concurrent DB operations before queuing.
 */

// Build connection config — prefer individual vars, fall back to DATABASE_URL
const connectionConfig = process.env.PGHOST
  ? {
      host:     process.env.PGHOST,
      port:     parseInt(process.env.PGPORT || '5432'),
      database: process.env.PGDATABASE || 'postgres',
      user:     process.env.PGUSER     || 'postgres',
      password: process.env.PGPASSWORD,
      ssl: { rejectUnauthorized: false }, // required for Supabase
    }
  : {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : false,
    };

const pool = new Pool({
  ...connectionConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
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
