const express = require('express');
const router = express.Router();
const { shortenUrl, listUrls } = require('../controllers/urlController');
const rateLimiter = require('../middleware/rateLimiter');

// POST /api/shorten — rate limited to 10 requests/minute per IP
router.post('/shorten', rateLimiter({ maxRequests: 10, windowSeconds: 60 }), shortenUrl);

// GET /api/urls — list all recent short URLs
router.get('/urls', listUrls);

module.exports = router;
