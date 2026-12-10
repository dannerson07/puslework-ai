const mongoose = require("mongoose");
const dns = require("node:dns");
const logger = require("./logger");

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    throw Object.assign(new Error("Missing MongoDB URI"), { code: "MISSING_URI" });
  }

  if (process.env.ATLAS_DNS_SERVERS) {
    dns.setServers(process.env.ATLAS_DNS_SERVERS.split(",").map((ip) => ip.trim()));
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: "pulseworksDB",
    serverSelectionTimeoutMS: 10000,
  });

  logger.info("MongoDB connected", { database: mongoose.connection.name });
}

module.exports = connectDB;
