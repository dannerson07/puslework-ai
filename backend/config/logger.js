const fs = require("node:fs");
const path = require("node:path");
const { createLogger, format, transports } = require("winston");

const logsDir = path.join(__dirname, "..", "logs");
fs.mkdirSync(logsDir, { recursive: true });

const fileFormat = format.combine(
  format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  format.errors({ stack: true }),
  format.json()
);

const consoleFormat = format.combine(
  format.colorize(),
  format.timestamp({ format: "HH:mm:ss" }),
  format.printf(({ timestamp, level, message, ...meta }) => {
    const details = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `[${timestamp}] ${level}: ${message}${details}`;
  })
);

const logger = createLogger({
  level: process.env.LOG_LEVEL || "info",
  silent: process.env.NODE_ENV === "test",
  defaultMeta: { service: "pulseworks-backend" },
  transports: [
    new transports.File({
      filename: path.join(logsDir, "error.log"),
      level: "error",
      format: fileFormat,
    }),
    new transports.File({
      filename: path.join(logsDir, "actions.log"),
      level: "info",
      format: fileFormat,
    }),
    new transports.File({
      filename: path.join(logsDir, "combined.log"),
      format: fileFormat,
    }),
    new transports.Console({
      format: consoleFormat,
    }),
  ],
});

module.exports = logger;
