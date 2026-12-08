const express = require("express");
const { createUser } = require("../controllers/userController");
const { login, getMe } = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

router.post("/register", createUser);
router.post("/login", login);
router.get("/me", requireAuth, getMe);

module.exports = router;
