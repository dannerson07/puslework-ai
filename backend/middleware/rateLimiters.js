const { rateLimit } = require("express-rate-limit");

const isTestEnv = () => process.env.NODE_ENV === "test";

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: isTestEnv,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many authentication attempts. Please wait a few minutes and try again.",
  },
});

const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 240,
  skip: isTestEnv,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please slow down and try again shortly.",
  },
});

module.exports = { authRateLimiter, apiRateLimiter };
