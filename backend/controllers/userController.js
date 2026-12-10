const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const mongoose = require("mongoose");
const { getAdminIds, recordAndBroadcastActivity } = require("../services/activityService");
const { getIO, syncUserRooms, disconnectUserSockets } = require("../services/socketService");
const logger = require("../config/logger");

async function createUser(req, res, next) {
  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const isAdminRequest = req.user?.role === "admin";
  const allowedFields = isAdminRequest
    ? ["fullName", "email", "password", "role"]
    : ["fullName", "email", "password"];
  const hasUnknownField = Object.keys(body).some(
    (field) => !allowedFields.includes(field)
  );

  if (hasUnknownField) {
    return res.status(400).json({
      error: isAdminRequest
        ? "Only fullName, email, password, and role are allowed."
        : "Only fullName, email, and password are allowed.",
    });
  }

  const { fullName, email, password, role } = body;

  if (["fullName", "email", "password"].some((field) => typeof body[field] !== "string")) {
    return res.status(400).json({
      error: "Full name, email, and password are required and must be text.",
    });
  }

  if (role !== undefined && (typeof role !== "string" || !["employee", "manager", "admin"].includes(role))) {
    return res.status(400).json({ error: "Choose employee, manager, or admin." });
  }

  try {
    const user = await User.create({
      fullName,
      email,
      password,
      ...(isAdminRequest && role ? { role } : {}),
    });
    const performerId = req.user?._id ?? user._id;
    const adminIds = await getAdminIds(performerId);
    await recordAndBroadcastActivity({
      type: "user_created",
      category: "admin",
      message: req.user
        ? `${req.user.fullName} created user ${user.fullName} (${user.role}).`
        : `${user.fullName} registered a new account.`,
      performedBy: performerId,
      targetUser: user._id,
      recipientIds: adminIds,
    });
    return res.status(201).json(user);
  } catch (error) {
    return next(error);
  }
}

async function listUsers(req, res, next) {
  const params = req.query;
  const keys = Object.keys(params);
  const allowed = ["search", "role", "status", "page", "limit"];
  if (keys.some(key => !allowed.includes(key) || typeof params[key] !== "string")) {
    return res.status(400).json({ error: "Use each supported directory parameter only once." });
  }
  const { search = "", role = "", status = "", page = "1", limit = "10" } = params;
  const term = search.trim();
  if (term.length > 100) return res.status(400).json({ error: "Keep search within 100 characters." });
  if (role && !["admin", "manager", "employee"].includes(role)) {
    return res.status(400).json({ error: "Choose admin, manager, or employee." });
  }
  if (status && !["active", "inactive"].includes(status)) {
    return res.status(400).json({ error: "Choose active or inactive." });
  }
  const pageNumber = Number(page);
  const pageSize = Number(limit);
  const offset = (pageNumber - 1) * pageSize;
  if (!/^[1-9]\d*$/.test(page) || !/^[1-9]\d*$/.test(limit) ||
      !Number.isSafeInteger(pageNumber) || !Number.isSafeInteger(offset) || pageSize > 100) {
    return res.status(400).json({ error: "Use a positive page number and a limit from 1 to 100." });
  }

  const filter = { _id: { $ne: req.user._id } };
  if (role) filter.role = role;
  if (status === "active") filter.isActive = { $ne: false };
  if (status === "inactive") filter.isActive = false;
  if (term) {
    const match = new RegExp(RegExp.escape(term), "i");
    filter.$or = [{ fullName: match }, { email: match }];
  }
  try {
    const query = User.find(filter).sort({ fullName: 1, _id: 1 });
    if (!keys.length) return res.json(await query);
    const [users, total] = await Promise.all([
      query.skip(offset).limit(pageSize),
      User.countDocuments(filter),
    ]);
    return res.json({ users, page: pageNumber, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    return next(error);
  }
}

async function getUserById(req, res, next) {
  const { id } = req.params;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  try {
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    return res.status(200).json(user);
  } catch (error) {
    return next(error);
  }
}

async function updateUser(req, res, next) {
  const { id } = req.params;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const fields = Object.keys(body);
  const allowedFields = ["fullName", "email", "password"];

  if (fields.length === 0) {
    return res.status(400).json({ error: "Provide at least one field to update." });
  }

  if (fields.some((field) => !allowedFields.includes(field))) {
    return res.status(400).json({
      error: "Only fullName, email, and password can be updated.",
    });
  }

  if (fields.some((field) => typeof body[field] !== "string")) {
    return res.status(400).json({ error: "Each supplied field must be text." });
  }

  try {
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    for (const field of fields) {
      user.set(field, body[field]);
    }

    await user.save();
    const adminIds = await getAdminIds(req.user._id);
    await recordAndBroadcastActivity({
      type: "user_updated",
      category: "admin",
      message: `${req.user.fullName} updated ${user.fullName}'s profile details.`,
      performedBy: req.user._id,
      targetUser: user._id,
      recipientIds: [...adminIds, user._id],
    });
    return res.status(200).json(user);
  } catch (error) {
    return next(error);
  }
}

async function deleteUser(req, res, next) {
  const { id } = req.params;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  try {
    if (req.user.role === "admin" && req.user._id.equals(id)) {
      return res.status(403).json({ error: "You cannot delete your own Admin account." });
    }
    const [leadsTeam, managesProject] = await Promise.all([
      Team.exists({ leaderId: id }),
      Project.exists({ managerId: id }),
    ]);
    if (leadsTeam || managesProject) {
      return res.status(409).json({
        error: "Reassign teams led or projects managed by this user before deleting their account.",
      });
    }

    const result = await User.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    await Team.updateMany({ memberIds: id }, { $pull: { memberIds: id } });
    await disconnectUserSockets(id);
    logger.info("Workspace action", {
      actionType: "user_deleted",
      category: "admin",
      performedBy: req.user.id,
      targetUser: id,
    });
    const io = getIO();
    if (io) {
      io.to("admins").emit("workspace:sync", { category: "admin", targetUserId: id });
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

async function promoteEmployee(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }
  const role = req.body?.role;
  if (!["employee", "manager", "admin"].includes(role) || Object.keys(req.body).length !== 1) {
    return res.status(400).json({ error: "Choose Employee, Manager, or Admin as the role." });
  }
  try {
    if (req.user._id.equals(id)) {
      return res.status(403).json({ error: "You cannot change your own Admin role." });
    }
    const user = await User.findByIdAndUpdate(
      id,
      { $set: { role } },
      { returnDocument: "after", runValidators: true }
    );
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    await syncUserRooms(user._id);
    const adminIds = await getAdminIds(req.user._id);
    await recordAndBroadcastActivity({
      type: "user_role_updated",
      category: "admin",
      message: `${req.user.fullName} changed ${user.fullName}'s role to ${user.role}.`,
      performedBy: req.user._id,
      targetUser: user._id,
      recipientIds: [...adminIds, user._id],
    });
    return res.json(user);
  } catch (error) {
    return next(error);
  }
}

async function setUserActivation(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  const body = req.body;
  if (typeof body?.isActive !== "boolean" || Object.keys(body).length !== 1) {
    return res.status(400).json({ error: "Send only isActive with a value of true or false." });
  }

  try {
    if (!body.isActive && req.user._id.equals(id)) {
      return res.status(403).json({ error: "You cannot deactivate your own Admin account." });
    }
    const user = await User.findByIdAndUpdate(
      id,
      { $set: { isActive: body.isActive } },
      { returnDocument: "after", runValidators: true }
    );
    if (!user) return res.status(404).json({ error: "User not found." });
    if (!body.isActive) {
      await disconnectUserSockets(user._id);
    }
    const adminIds = await getAdminIds(req.user._id);
    await recordAndBroadcastActivity({
      type: body.isActive ? "user_activated" : "user_deactivated",
      category: "admin",
      message: `${req.user.fullName} ${body.isActive ? "activated" : "deactivated"} ${user.fullName}'s account.`,
      performedBy: req.user._id,
      targetUser: user._id,
      recipientIds: adminIds,
    });
    return res.json(user);
  } catch (error) {
    return next(error);
  }
}

module.exports = { createUser, listUsers, getUserById, updateUser, deleteUser, promoteEmployee, setUserActivation };
