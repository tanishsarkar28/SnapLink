const UAParser = require('ua-parser-js');
const geoip = require('geoip-lite');
const { query } = require('../config/database');

// ── Helpers ───────────────────────────────────────────────────

/**
 * Parse User-Agent string → browser, OS, device type
 * ua-parser-js uses a bundled regex database — no API call needed.
 */
function parseUserAgent(uaString) {
  const parser = new UAParser(uaString);
  const r = parser.getResult();
  return {
    browser: r.browser.name || 'Unknown',
    os: r.os.name || 'Unknown',
    deviceType: r.device.type || 'desktop', // 'mobile' | 'tablet' | undefined→desktop
  };
}

/**
 * Lookup IP → country + city using the bundled MaxMind GeoLite2 DB.
 * geoip-lite ships the database file locally — zero API key or latency.
 * Trade-off: city-level accuracy is ~70%, country is ~99%.
 */
function getGeoLocation(ip) {
  if (!ip || ip === '::1' || ip === '127.0.0.1') {
    return { country: 'Localhost', city: 'Localhost' };
  }
  const geo = geoip.lookup(ip);
  return {
    country: geo?.country || 'Unknown',
    city: geo?.city || 'Unknown',
  };
}

// ── Core Functions ────────────────────────────────────────────

/**
 * Record a click event — called on every redirect.
 * This is called with .catch() in the controller so it NEVER
 * blocks or slows the redirect response. Fire-and-forget.
 */
async function recordClick(shortCode, req) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
  const uaString = req.headers['user-agent'] || '';
  const referer = req.headers['referer'] || req.headers['referrer'] || 'Direct';

  const { browser, os, deviceType } = parseUserAgent(uaString);
  const { country, city } = getGeoLocation(ip);

  await Promise.all([
    // Insert the click record
    query(
      `INSERT INTO clicks
         (short_code, ip_address, user_agent, referer, device_type, browser, os, country, city)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [shortCode, ip, uaString, referer, deviceType, browser, os, country, city]
    ),
    // Atomic increment on the URL row — avoids a COUNT(*) query for the badge
    query('UPDATE urls SET click_count = click_count + 1 WHERE short_code = $1', [shortCode]),
  ]);
}

/**
 * Full analytics for a single short code.
 * Uses Promise.all to run all 6 queries in parallel — one round-trip.
 */
async function getAnalytics(shortCode) {
  const [urlInfo, dailyClicks, devices, browsers, countries, referrers] = await Promise.all([
    query(
      'SELECT short_code, original_url, click_count, created_at FROM urls WHERE short_code = $1',
      [shortCode]
    ),
    // Clicks grouped by day for the last 30 days → Line chart
    query(
      `SELECT DATE(clicked_at) AS date, COUNT(*) AS count
       FROM clicks
       WHERE short_code = $1 AND clicked_at >= NOW() - INTERVAL '30 days'
       GROUP BY DATE(clicked_at)
       ORDER BY date ASC`,
      [shortCode]
    ),
    // Device breakdown → Doughnut chart
    query(
      `SELECT device_type, COUNT(*) AS count
       FROM clicks WHERE short_code = $1
       GROUP BY device_type ORDER BY count DESC`,
      [shortCode]
    ),
    // Top browsers → Bar chart
    query(
      `SELECT browser, COUNT(*) AS count
       FROM clicks WHERE short_code = $1
       GROUP BY browser ORDER BY count DESC LIMIT 5`,
      [shortCode]
    ),
    // Top countries → Bar chart
    query(
      `SELECT country, COUNT(*) AS count
       FROM clicks WHERE short_code = $1
       GROUP BY country ORDER BY count DESC LIMIT 10`,
      [shortCode]
    ),
    // Top referrers → Bar chart
    query(
      `SELECT referer, COUNT(*) AS count
       FROM clicks WHERE short_code = $1
       GROUP BY referer ORDER BY count DESC LIMIT 5`,
      [shortCode]
    ),
  ]);

  if (urlInfo.rows.length === 0) {
    throw Object.assign(new Error('URL not found'), { status: 404 });
  }

  return {
    url: urlInfo.rows[0],
    dailyClicks: dailyClicks.rows,
    deviceBreakdown: devices.rows,
    browserBreakdown: browsers.rows,
    countryBreakdown: countries.rows,
    refererBreakdown: referrers.rows,
  };
}

/**
 * Overview analytics — aggregated across all URLs
 */
async function getOverviewAnalytics() {
  const [totalRow, topUrls, last7Days, deviceBreakdown] = await Promise.all([
    query('SELECT COALESCE(SUM(click_count), 0) AS total, COUNT(*) AS total_urls FROM urls'),
    query(
      `SELECT short_code, original_url, click_count
       FROM urls ORDER BY click_count DESC LIMIT 5`
    ),
    query(
      `SELECT DATE(clicked_at) AS date, COUNT(*) AS count
       FROM clicks
       WHERE clicked_at >= NOW() - INTERVAL '7 days'
       GROUP BY DATE(clicked_at)
       ORDER BY date ASC`
    ),
    query(
      `SELECT device_type, COUNT(*) AS count
       FROM clicks GROUP BY device_type ORDER BY count DESC`
    ),
  ]);

  return {
    totalClicks: parseInt(totalRow.rows[0].total),
    totalUrls: parseInt(totalRow.rows[0].total_urls),
    topUrls: topUrls.rows,
    last7Days: last7Days.rows,
    deviceBreakdown: deviceBreakdown.rows,
  };
}

module.exports = { recordClick, getAnalytics, getOverviewAnalytics };
