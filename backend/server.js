const express = require("express");
const connectDB = require("./config/dbConfig");
const helmetConfig = require("./config/helmetConfig");
const corsConfig = require("./config/corsConfig");
const employeeRoutes = require("./routes/employeeRoutes");
const userRoutes = require("./routes/userRoutes");
const errorHandler = require("./middleware/errorHandler");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();
const port = process.env.PORT || 5000;

app.use(helmetConfig);
app.use(corsConfig);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "pulseworks-backend",
  });
});

app.use("/api/employees", employeeRoutes);
app.use("/users", userRoutes);
app.use("/tasks", taskRoutes);
app.use("/auth", authRoutes);
app.use(errorHandler);

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      console.error("Set a strong JWT_SECRET in backend/.env before starting.");
      process.exitCode = 1;
      return;
    }

    await connectDB();

    app.listen(port, () => {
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
