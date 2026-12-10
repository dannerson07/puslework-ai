const { Server } = require("socket.io");
const mongoose = require("mongoose");
const { verifyAccessToken } = require("../config/jwtConfig");
const { cookieName } = require("../config/authCookie");
const User = require("../models/User");
const Team = require("../models/Team");
const logger = require("../config/logger");

const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

let ioInstance = null;

function parseCookies(cookieHeader = "") {
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

async function joinScopedRooms(socket, user) {
  socket.join(`user:${user._id}`);
  if (user.role === "admin") {
    socket.join("admins");
  }
  const teams = await Team.find({
    $or: [{ leaderId: user._id }, { memberIds: user._id }],
  }).select("_id");
  for (const team of teams) {
    socket.join(`team:${team._id}`);
  }
}

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: frontendOrigin,
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || "");
      const token = cookies[cookieName];
      if (!token) {
        logger.warn("Socket connection rejected: missing auth cookie", { socketId: socket.id });
        return next(new Error("Sign in to continue."));
      }

      let claims;
      try {
        claims = verifyAccessToken(token);
      } catch {
        logger.warn("Socket connection rejected: invalid token", { socketId: socket.id });
        return next(new Error("Invalid or expired token."));
      }

      if (typeof claims?.sub !== "string" || !mongoose.isObjectIdOrHexString(claims.sub)) {
        return next(new Error("Invalid token."));
      }

      const user = await User.findById(claims.sub).select("_id fullName email role isActive");
      if (!user) {
        return next(new Error("Account no longer exists."));
      }
      if (user.isActive === false) {
        logger.warn("Socket connection rejected: deactivated user", { userId: String(user._id) });
        return next(new Error("Your account is deactivated."));
      }

      socket.user = user;
      return next();
    } catch (error) {
      return next(error);
    }
  });

  ioInstance.on("connection", async (socket) => {
    try {
      await joinScopedRooms(socket, socket.user);
      logger.info("Socket connected", {
        socketId: socket.id,
        userId: String(socket.user._id),
        role: socket.user.role,
      });
      socket.on("disconnect", (reason) => {
        logger.info("Socket disconnected", {
          socketId: socket.id,
          userId: String(socket.user._id),
          reason,
        });
      });
    } catch {
      socket.disconnect(true);
    }
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

async function syncUserRooms(userId) {
  if (!ioInstance || !userId) return;
  try {
    const sockets = await ioInstance.in(`user:${userId}`).fetchSockets();
    if (!sockets.length) return;
    const user = await User.findById(userId).select("_id role isActive");
    if (!user || user.isActive === false) {
      for (const s of sockets) s.disconnect(true);
      return;
    }
    const teams = await Team.find({
      $or: [{ leaderId: user._id }, { memberIds: user._id }],
    }).select("_id");
    const desiredTeamRooms = new Set(teams.map((t) => `team:${t._id}`));

    for (const s of sockets) {
      s.user = user;
      if (user.role === "admin") s.join("admins");
      else s.leave("admins");

      for (const room of s.rooms) {
        if (room.startsWith("team:") && !desiredTeamRooms.has(room)) {
          s.leave(room);
        }
      }
      for (const room of desiredTeamRooms) {
        s.join(room);
      }
    }
  } catch {
    // Room sync is best-effort for active sockets
  }
}

async function disconnectUserSockets(userId) {
  if (!ioInstance || !userId) return;
  try {
    const sockets = await ioInstance.in(`user:${userId}`).fetchSockets();
    for (const s of sockets) {
      s.disconnect(true);
    }
  } catch {
    // Ignore socket cleanup errors
  }
}

module.exports = {
  initSocket,
  getIO,
  syncUserRooms,
  disconnectUserSockets,
};
