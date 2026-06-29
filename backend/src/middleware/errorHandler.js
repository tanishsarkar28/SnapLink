/**
 * Global error handler — Express convention: 4 params = error handler
 *
 * Catches any error thrown or passed to next(err) anywhere in the app.
 * Returns a consistent JSON shape so the frontend always knows what to expect.
 */
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';

  if (status >= 500) {
    console.error(`[ERROR] ${req.method} ${req.path} →`, err);
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
