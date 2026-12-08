const mongoose = require("mongoose");
const Task = require("../models/Task");
const User = require("../models/User");

const taskFields = [
    "title",
    "description",
    "assignedEmployeeId",
    "priority",
    "dueDate",
    "status",
];

function taskScope(user) {
    if (user.role === "admin") return {};
    if (user.role === "manager") {
        return { $or: [{ createdBy: user._id }, { assignedEmployeeId: user._id }] };
    }
    return { assignedEmployeeId: user._id };
}

function eligibleAssignee(user, id) {
    const filter = { _id: id };
    if (user.role === "manager" && !user._id.equals(id)) filter.role = "employee";
    return User.exists(filter);
}

function isValidDueDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

async function createTask(req, res, next) {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ error: "Send a JSON object." });
    }

    for (const [field, value] of Object.entries(body)) {
        if (!taskFields.includes(field)) {
            return res.status(400).json({ error: "Unknown task field." });
        }

        if (typeof value !== "string") {
            return res.status(400).json({ error: `${field} must be text.` });
        }
    }

    if (!mongoose.isObjectIdOrHexString(body.assignedEmployeeId)) {
        return res.status(400).json({
            error: "Provide a valid assigned user ID.",
        });
    }

    if (!isValidDueDate(body.dueDate)) {
        return res.status(400).json({ error: "Provide a valid date in YYYY-MM-DD format." });
    }

    const dueDate = new Date(`${body.dueDate}T00:00:00.000Z`);

    try {
        const task = new Task({ ...body, dueDate, createdBy: req.user._id });
        await task.validate();

        const assignee = await eligibleAssignee(req.user, task.assignedEmployeeId);
        if (!assignee) {
            return res.status(404).json({ error: "Assigned user not found." });
        }

        await task.save();
        return res.status(201).json(task);
    } catch (error) {
        return next(error);
    }
}

async function listTasks(req, res, next) {
    try {
        const tasks = await Task.find(taskScope(req.user))
            .populate("assignedEmployeeId", "fullName");

        return res.status(200).json(tasks);
    } catch (error) {
        return next(error);
    }
}

async function getTaskById(req, res, next) {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({ error: "Invalid task ID." });
    }

    try {
        const task = await Task.findOne({ _id: id, ...taskScope(req.user) })
            .populate("assignedEmployeeId", "fullName");

        if (!task) {
            return res.status(404).json({ error: "Task not found." });
        }

        return res.status(200).json(task);
    } catch (error) {
        return next(error);
    }
}

async function updateTask(req, res, next) {
  const { id } = req.params;
  const body = req.body;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid task ID." });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const fields = Object.keys(body);
  if (req.user.role === "employee" && fields.some((field) => field !== "status")) {
    return res.status(403).json({ error: "Employees can only change task status." });
  }

  if (fields.length === 0) {
    return res.status(400).json({ error: "Provide at least one field to update." });
  }

  for (const field of fields) {
    if (!taskFields.includes(field)) {
      return res.status(400).json({ error: "Unknown task field." });
    }

    if (typeof body[field] !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  const changes = { ...body };

  if (Object.hasOwn(changes, "dueDate")) {
    if (!isValidDueDate(changes.dueDate)) {
      return res.status(400).json({ error: "Provide a valid date in YYYY-MM-DD format." });
    }
    changes.dueDate = new Date(`${changes.dueDate}T00:00:00.000Z`);
  }

  try {
    if (Object.hasOwn(changes, "assignedEmployeeId")) {
      if (!mongoose.isObjectIdOrHexString(changes.assignedEmployeeId)) {
        return res.status(400).json({ error: "Provide a valid assigned user ID." });
      }

      const assignee = await eligibleAssignee(req.user, changes.assignedEmployeeId);
      if (!assignee) {
        return res.status(404).json({ error: "Assigned user not found." });
      }
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, ...taskScope(req.user) },
      { $set: changes },
      { new: true, runValidators: true }
    ).populate("assignedEmployeeId", "fullName");

    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    return res.status(200).json(task);
  } catch (error) {
    return next(error);
  }
}

async function deleteTask(req, res, next) {
  const { id } = req.params;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid task ID." });
  }

  try {
    const result = await Task.deleteOne({ _id: id });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Task not found." });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { createTask, listTasks, getTaskById, updateTask, deleteTask };
