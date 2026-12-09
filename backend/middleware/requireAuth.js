const { verifyAccessToken } = require("../config/jwtConfig");
const { cookieName } = require("../config/authCookie");
const mongoose = require("mongoose");
const User = require("../models/User");

async function requireAuth(req, res, next) {
  const token = req.cookies?.[cookieName];

  if (!token) {
    return res.status(401).json({ error: "Sign in to continue." });
  }

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  if (typeof claims?.sub !== "string" || !mongoose.isObjectIdOrHexString(claims.sub)) {
    return res.status(401).json({ error: "Invalid token." });
  }

  try {
    const user = await User.findById(claims.sub).select(
      "_id fullName email role profileImage isActive"
    );

    if (!user) {
      return res.status(401).json({ error: "Account no longer exists." });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        error: "Your account is deactivated. Contact an administrator.",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
