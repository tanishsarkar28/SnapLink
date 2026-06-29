const { getAnalytics, getOverviewAnalytics } = require('../services/analyticsService');

/**
 * GET /api/analytics/overview
 * Aggregated stats across all URLs.
 */
async function overviewAnalytics(req, res, next) {
  try {
    const data = await getOverviewAnalytics();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/analytics/:shortCode
 * Per-URL analytics with breakdown charts.
 */
async function urlAnalytics(req, res, next) {
  try {
    const { shortCode } = req.params;
    const data = await getAnalytics(shortCode);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { overviewAnalytics, urlAnalytics };
