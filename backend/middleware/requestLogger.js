const logger = require("../config/logger");

function requestLogger(req, res, next) {
  const start = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const meta = {
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      userId: req.user?.id || null,
      role: req.user?.role || null,
      ip: req.ip,
    };

    if (res.statusCode >= 500) {
      logger.error("HTTP request failed", meta);
    } else if (res.statusCode >= 400) {
      logger.warn("HTTP request rejected", meta);
    } else {
      logger.info("HTTP request completed", meta);
    }
  });

  next();
}

module.exports = requestLogger;
