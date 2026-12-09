const express = require("express");
const requireAuth = require("../middleware/requireAuth");
const aiRateLimiter = require("../middleware/aiRateLimiter");
const { summarize } = require("../controllers/aiController");

const router = express.Router();

router.post("/summarize", requireAuth, aiRateLimiter, summarize);

module.exports = router;