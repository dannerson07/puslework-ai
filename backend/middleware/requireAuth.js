const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

async function requireAuth(req, res, next) {
  const header = req.get("Authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/i.exec(header);

  if (!match) {
    return res.status(401).json({ error: "Sign in to continue." });
  }

  let claims;
  try {
    claims = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  if (typeof claims?.sub !== "string" || !mongoose.isObjectIdOrHexString(claims.sub)) {
    return res.status(401).json({ error: "Invalid token." });
  }

  try {
    const user = await User.findById(claims.sub).select("_id fullName email role profileImage");

    if (!user) {
      return res.status(401).json({ error: "Account no longer exists." });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
