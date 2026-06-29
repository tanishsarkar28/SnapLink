const { query } = require('../config/database');

/**
 * initDB — idempotent schema migration
 *
 * Runs on every server start. "IF NOT EXISTS" makes it safe to re-run.
 * In production you'd use a proper migration tool (Flyway, Liquibase, node-pg-migrate),
 * but for this project a single migration file is clean enough.
 */
async function initDB() {
  console.log('📦 Running database migrations…');

  // ── urls table ────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS urls (
      id          SERIAL PRIMARY KEY,
      short_code  VARCHAR(20) UNIQUE NOT NULL,
      original_url TEXT NOT NULL,
      creator_ip  VARCHAR(45),
      click_count INTEGER DEFAULT 0,
      is_active   BOOLEAN DEFAULT TRUE,
      expires_at  TIMESTAMPTZ,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // ── clicks table ──────────────────────────────────────────────
  // Each row = one click event. Never updated — append-only.
  // This is your audit log; aggregates are computed at query time.
  await query(`
    CREATE TABLE IF NOT EXISTS clicks (
      id          BIGSERIAL PRIMARY KEY,
      short_code  VARCHAR(20) NOT NULL REFERENCES urls(short_code) ON DELETE CASCADE,
      clicked_at  TIMESTAMPTZ DEFAULT NOW(),
      ip_address  VARCHAR(45),
      user_agent  TEXT,
      referer     TEXT,
      device_type VARCHAR(20),
      browser     VARCHAR(50),
      os          VARCHAR(50),
      country     VARCHAR(5),
      city        VARCHAR(100)
    )
  `);

  // Index on short_code + clicked_at for fast analytics range queries
  await query(`
    CREATE INDEX IF NOT EXISTS idx_clicks_short_code_time
    ON clicks (short_code, clicked_at DESC)
  `);

  // Index on urls.short_code for fast redirect lookups
  await query(`
    CREATE INDEX IF NOT EXISTS idx_urls_short_code
    ON urls (short_code)
    WHERE is_active = TRUE
  `);

  console.log('✅ Database migrations complete');
}

module.exports = { initDB };
