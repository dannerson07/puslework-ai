const express = require("express");
const cookieParser = require("cookie-parser");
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
const fileRoutes = require("./routes/fileRoutes");

const app = express();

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
app.use(
  "/api/employees",
  require("./middleware/requireAuth"),
  require("./middleware/allowRoles")("admin"),
  employeeRoutes
);
app.use(["/api/users", "/users"], userRoutes);
app.use(["/api/tasks", "/tasks"], taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", activityRoutes);
app.use("/api/files", fileRoutes);
app.use(errorHandler);

module.exports = app;