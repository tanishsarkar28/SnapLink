const { Pool } = require('pg');

/**
 * PostgreSQL connection pool
 *
 * WHY MANUAL URL PARSING?
 * Node's built-in URL parser and pg-connection-string both fail when the password
 * contains special characters (&, !, ?, $) — even when percent-encoded.
 * Regex-based parsing extracts each component as a plain string so the password
 * is passed to pg without any URL decoding/encoding step.
 *
 * WHY A POOL?
 * Creating a new TCP connection on every request takes ~20ms.
 * A pool keeps N connections open and reuses them.
 */

/**
 * Parse a postgres:// URL with regex — handles special chars in passwords.
 * Supports both encoded (%26) and raw (&) passwords.
 */
function parseDbUrl(url) {
  // Matches: protocol://user:password@host:port/database
  // The password group is non-greedy up to the LAST @ before host:port
  const match = url.match(
    /^(?:postgresql|postgres):\/\/([^:]+):(.+)@([^:@\/]+):(\d+)\/([^?]+)/
  );
  if (!match) throw new Error('Cannot parse DATABASE_URL — check the format');
  const [, user, password, host, port, database] = match;
  return {
    user:     decodeURIComponent(user),
    password: decodeURIComponent(password),
    host,
    port:     parseInt(port),
    database,
  };
}

let connectionConfig;

if (process.env.PGHOST) {
  // Individual params — password passed as plain string, no encoding needed
  connectionConfig = {
    host:     process.env.PGHOST,
    port:     parseInt(process.env.PGPORT || '5432'),
    database: process.env.PGDATABASE || 'postgres',
    user:     process.env.PGUSER     || 'postgres',
    password: process.env.PGPASSWORD,
    ssl:      { rejectUnauthorized: false },
  };
} else if (process.env.DATABASE_URL) {
  // Parse manually — avoids URL parser choking on special chars
  connectionConfig = {
    ...parseDbUrl(process.env.DATABASE_URL),
    ssl: process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
  };
} else {
  throw new Error('No database config found. Set PGHOST or DATABASE_URL.');
}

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
