const http = require("node:http");
const app = require("./app");
const connectDB = require("./config/dbConfig");
const { initSocket } = require("./services/socketService");

const server = http.createServer(app);
const port = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    await require("./models/User").updateMany(
      { role: "member" },
      { $set: { role: "employee" } }
    );
    initSocket(server);

    server.listen(port, () => {
      console.log(`PulseWorks backend running at http://localhost:${port}`);
    });
  } catch (error) {
    if (error.code === "MISSING_URI") {
      console.error("Set MONGODB_URI in backend/.env and start with node --env-file=.env server.js.");
    } else if (error.syscall === "querySrv" || error.syscall === "queryTxt") {
      console.error("Atlas DNS lookup failed:", error.code, error.syscall);
    } else if (error.name === "MongooseServerSelectionError") {
      console.error("Could not reach an Atlas server. Check cluster availability, IP access, and network connectivity.");
    } else {
      console.error("Backend startup failed:", error.name, error.code ?? "");
    }
    process.exitCode = 1;
  }
}

startServer();