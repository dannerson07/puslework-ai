const express = require("express");
const helmetConfig = require("./config/helmetConfig");
const corsConfig = require("./config/corsConfig");
const employeeRoutes = require("./routes/employeeRoutes");

const app = express();
const port = process.env.PORT || 5000;

app.use(helmetConfig);
app.use(corsConfig);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "pulseworks-backend",
  });
});

app.use(helmetConfig);
app.use(corsConfig);
app.use(express.json());

app.use("/api/employees", employeeRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "pulseworks-backend",
  });
});

app.listen(port, () => {
  console.log(`PulseWorks backend running at http://localhost:${port}`);
});
