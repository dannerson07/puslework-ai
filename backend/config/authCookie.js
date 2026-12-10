const { lifetimeSeconds } = require("./jwtConfig");

const cookieName = "token";
const isProduction = process.env.NODE_ENV === "production";
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

function setAuthCookie(res, token) {
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetimeSeconds * 1000 });
}

function clearAuthCookie(res) {
  res.clearCookie(cookieName, cookieOptions);
}

module.exports = { cookieName, setAuthCookie, clearAuthCookie };
