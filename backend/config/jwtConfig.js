const jwt = require("jsonwebtoken");

const secret = process.env.JWT_SECRET;
const algorithm = "HS256";
const lifetimeSeconds = Number(process.env.JWT_TTL_SECONDS ?? 3600);

if (!secret || secret.length < 32) {
  throw new Error("Set a JWT_SECRET of at least 32 characters in backend/.env.");
}

if (!Number.isSafeInteger(lifetimeSeconds) || lifetimeSeconds < 1) {
  throw new Error("JWT_TTL_SECONDS must be a positive integer.");
}

function signAccessToken(userId) {
  return jwt.sign({}, secret, {
    algorithm,
    subject: userId,
    expiresIn: lifetimeSeconds,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, secret, { algorithms: [algorithm] });
}

module.exports = { signAccessToken, verifyAccessToken, lifetimeSeconds };
