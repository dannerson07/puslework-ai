const bcrypt = require("bcryptjs");
const { signAccessToken, verifyAccessToken } = require("../config/jwtConfig");
const { cookieName, setAuthCookie, clearAuthCookie } = require("../config/authCookie");
const User = require("../models/User");
const { disconnectUserSockets } = require("../services/socketService");
const logger = require("../config/logger");

async function login(req, res, next) {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ error: "Enter a valid email and password." });
  }

  try {
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user || !(await bcrypt.compare(password, user.password))) {
      logger.warn("Auth login failed", { email: email.trim().toLowerCase(), ip: req.ip });
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (user.isActive === false) {
      logger.warn("Auth login blocked: deactivated user", { userId: user.id, email: user.email });
      return res.status(403).json({
        error: "Your account is deactivated. Contact an administrator.",
      });
    }

    const token = signAccessToken(user.id);

    setAuthCookie(res, token);
    logger.info("Auth login succeeded", { userId: user.id, role: user.role });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

function getMe(req, res) {
  res.set("Cache-Control", "no-store");
  return res.json(req.user);
}

async function logout(req, res) {
  const token = req.cookies?.[cookieName];
  if (token) {
    try {
      const claims = verifyAccessToken(token);
      if (claims?.sub) {
        await disconnectUserSockets(claims.sub);
        logger.info("Auth logout", { userId: claims.sub });
      }
    } catch {
      // Ignore expired/invalid token on logout
    }
  }
  clearAuthCookie(res);
  return res.status(204).end();
}

module.exports = { login, getMe, logout };
