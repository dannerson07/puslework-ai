const { rateLimit } = require("express-rate-limit");

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "You have reached your summary limit. Try again in a minute.",
  },
});

module.exports = aiRateLimiter;