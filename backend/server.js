const http = require("node:http");
const app = require("./app");
const connectDB = require("./config/dbConfig");
const logger = require("./config/logger");
const { initSocket } = require("./services/socketService");

const server = http.createServer(app);
const port = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    await require("./models/User").updateMany({ role: "member" }, { $set: { role: "employee" } });
    initSocket(server);

    server.listen(port, () => {
      logger.info("PulseWorks backend started", { port, url: `http://localhost:${port}` });
    });
  } catch (error) {
    if (error.code === "MISSING_URI") {
      logger.error("Set MONGODB_URI in backend/.env and start with node --env-file=.env server.js.");
    } else if (error.syscall === "querySrv" || error.syscall === "queryTxt") {
      logger.error("Atlas DNS lookup failed", { code: error.code, syscall: error.syscall });
    } else if (error.name === "MongooseServerSelectionError") {
      logger.error("Could not reach an Atlas server. Check cluster availability, IP access, and network connectivity.");
    } else {
      logger.error("Backend startup failed", { name: error.name, code: error.code ?? "" });
    }
    process.exitCode = 1;
  }
}

startServer();
