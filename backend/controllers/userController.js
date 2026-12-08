const User = require("../models/User");
const mongoose = require("mongoose");

async function createUser(req, res, next) {
  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const allowedFields = ["fullName", "email", "password"];
  const hasUnknownField = Object.keys(body).some(
    (field) => !allowedFields.includes(field)
  );

  if (hasUnknownField) {
    return res.status(400).json({
      error: "Only fullName, email, and password are allowed.",
    });
  }

  const { fullName, email, password } = body;

  if (allowedFields.some((field) => typeof body[field] !== "string")) {
    return res.status(400).json({
      error: "Full name, email, and password are required and must be text.",
    });
  }

  try {
    const user = await User.create({ fullName, email, password });
    return res.status(201).json(user);
  } catch (error) {
    return next(error);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await User.find({});
    return res.status(200).json(users);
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
    const result = await User.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "User not found." });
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
  if (!["manager", "admin"].includes(role) || Object.keys(req.body).length !== 1) {
    return res.status(400).json({ error: "Choose Manager or Admin as the new role." });
  }
  try {
    const user = await User.findOneAndUpdate(
      { _id: id, role: "employee" },
      { $set: { role } },
      { returnDocument: "after", runValidators: true }
    );
    if (user) return res.json(user);
    if (!(await User.exists({ _id: id }))) {
      return res.status(404).json({ error: "User not found." });
    }
    return res.status(409).json({ error: "This user is no longer an Employee. Refresh the list." });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createUser, listUsers, getUserById, updateUser, deleteUser, promoteEmployee };
