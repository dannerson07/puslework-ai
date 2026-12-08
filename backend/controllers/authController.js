const bcrypt = require("bcryptjs");
const { signAccessToken } = require("../config/jwtConfig");
const User = require("../models/User");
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
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signAccessToken(user.id);

    return res.json({ token });
  } catch (error) {
    return next(error);
  }
}

function getMe(req, res) {
  return res.json(req.user);
}

module.exports = { login, getMe };
