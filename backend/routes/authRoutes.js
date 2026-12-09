const express = require("express");
const { createUser } = require("../controllers/userController");
const { login, getMe, logout } = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");
const { authRateLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.post("/register", authRateLimiter, createUser);
router.post("/login", authRateLimiter, login);
router.post("/logout", logout);
router.get("/me", requireAuth, getMe);

module.exports = router;
