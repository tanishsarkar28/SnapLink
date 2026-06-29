const express = require('express');
const router = express.Router();
const { overviewAnalytics, urlAnalytics } = require('../controllers/analyticsController');

// GET /api/analytics/overview — overall stats
router.get('/overview', overviewAnalytics);

// GET /api/analytics/:shortCode — per-URL analytics
router.get('/:shortCode', urlAnalytics);

module.exports = router;
