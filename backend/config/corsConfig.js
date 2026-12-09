const cors = require("cors");

const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

const allowFrontend = cors({
  origin(requestOrigin, callback) {
    callback(null, requestOrigin === frontendOrigin);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
});

module.exports = function corsConfig(req, res, next) {
  const origin = req.get("Origin");
  const readOnly = ["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (!readOnly && origin && origin !== frontendOrigin) {
    return res.status(403).json({ error: "Request origin is not allowed." });
  }
  return allowFrontend(req, res, next);
};
