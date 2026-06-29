const { createShortUrl, resolveShortCode, getAllUrls } = require('../services/urlService');
const { recordClick } = require('../services/analyticsService');

/**
 * POST /api/shorten
 * Body: { url: "https://..." }
 * Response 201: { shortCode, shortUrl, originalUrl }
 */
async function shortenUrl(req, res, next) {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'url is required in request body' });
    }

    const creatorIp = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
    const shortCode = await createShortUrl(url, creatorIp);
    const shortUrl = `${req.protocol}://${req.get('host')}/${shortCode}`;

    res.status(201).json({ shortCode, shortUrl, originalUrl: url });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/urls
 * Returns the 50 most recent active short URLs.
 */
async function listUrls(req, res, next) {
  try {
    const urls = await getAllUrls();
    res.json(urls);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /:shortCode
 * The hot path — resolve short code and redirect.
 * Analytics are recorded asynchronously (fire-and-forget).
 */
async function redirectUrl(req, res, next) {
  try {
    const { shortCode } = req.params;
    const originalUrl = await resolveShortCode(shortCode);

    // 302 Temporary redirect → every hit reaches our server → accurate analytics
    // 301 Permanent would be cached by browsers, breaking click tracking.
    res.redirect(302, originalUrl);

    // Fire-and-forget: do NOT await — never block the redirect for analytics
    recordClick(shortCode, req).catch((err) =>
      console.error('[Analytics] recordClick failed:', err.message)
    );
  } catch (err) {
    next(err);
  }
}

module.exports = { shortenUrl, listUrls, redirectUrl };
