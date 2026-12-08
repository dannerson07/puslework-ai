const { lifetimeSeconds } = require("./jwtConfig");

const cookieName = "token";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

function setAuthCookie(res, token) {
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetimeSeconds * 1000 });
}

function clearAuthCookie(res) {
  res.clearCookie(cookieName, cookieOptions);
}

module.exports = { cookieName, setAuthCookie, clearAuthCookie };
