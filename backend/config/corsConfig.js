const cors = require("cors");

const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

module.exports = cors({
  origin(requestOrigin, callback) {
    callback(null, requestOrigin === frontendOrigin);
  },
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
});