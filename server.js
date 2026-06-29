require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { initDB } = require('./src/models/migrate');
const urlRoutes = require('./src/routes/urlRoutes');
const analyticsRoutes = require('./src/routes/analyticsRoutes');
const { redirectUrl } = require('./src/controllers/urlController');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(morgan('dev'));
app.use(express.json());

// ── API Routes ────────────────────────────────────────────────
app.use('/api', urlRoutes);
app.use('/api/analytics', analyticsRoutes);

// ── Redirect Route ────────────────────────────────────────────
// This is the hot path: cache-aside kicks in here.
// Every short link hit resolves to this single route.
app.get('/:shortCode', redirectUrl);

// ── Error Handler (must be last) ──────────────────────────────
app.use(errorHandler);

async function start() {
  await initDB(); // run migrations on boot
  app.listen(PORT, () => {
    console.log(`🚀 Server running → http://localhost:${PORT}`);
  });
}

start();
