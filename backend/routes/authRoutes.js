const express = require("express");
const { createUser } = require("../controllers/userController");
const { login, getMe, logout } = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

router.post("/register", createUser);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuth, getMe);

module.exports = router;
