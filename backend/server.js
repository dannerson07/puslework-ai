const http = require("node:http");
const express = require("express");
const cookieParser = require("cookie-parser");
const connectDB = require("./config/dbConfig");
const helmetConfig = require("./config/helmetConfig");
const corsConfig = require("./config/corsConfig");
const employeeRoutes = require("./routes/employeeRoutes");
const userRoutes = require("./routes/userRoutes");
const errorHandler = require("./middleware/errorHandler");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
const aiRoutes = require("./routes/aiRoutes");
const teamRoutes = require("./routes/teamRoutes");
const projectRoutes = require("./routes/projectRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const activityRoutes = require("./routes/activityRoutes");
const { apiRateLimiter } = require("./middleware/rateLimiters");
const { initSocket } = require("./services/socketService");

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 5000;

app.use(helmetConfig);
app.use(corsConfig);
app.use(cookieParser());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "pulseworks-backend",
  });
});

app.use("/api", apiRateLimiter);
app.use("/api/employees", require("./middleware/requireAuth"), require("./middleware/allowRoles")("admin"), employeeRoutes);
app.use(["/api/users", "/users"], userRoutes);
app.use(["/api/tasks", "/tasks"], taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", activityRoutes);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    await require("./models/User").updateMany({ role: "member" }, { $set: { role: "employee" } });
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
