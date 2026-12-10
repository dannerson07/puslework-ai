const mongoose = require("mongoose");
const Task = require("../models/Task");
const User = require("../models/User");
const Project = require("../models/Project");
const Team = require("../models/Team");
const {
  getTaskParticipantIds,
  recordAndBroadcastActivity,
} = require("../services/activityService");
const { getIO } = require("../services/socketService");
const logger = require("../config/logger");
const {
  isPlainObject,
  escapeRegex,
  isValidIsoDate,
  parseIsoDate,
  parsePagination,
} = require("../utils/queryHelpers");

const taskFields = [
  "title",
  "description",
  "projectId",
  "assignedEmployeeId",
  "priority",
  "dueDate",
  "status",
];

const VALID_PRIORITIES = ["low", "medium", "high"];
const VALID_STATUSES = ["pending", "in_progress", "in_review", "completed"];

async function taskScope(user) {
  if (user.role === "admin") return {};
  if (user.role === "manager") {
    const managedProjects = await Project.find({
      $or: [{ managerId: user._id }, { createdBy: user._id }],
    }).select("_id");
    const projectIds = managedProjects.map((p) => p._id);
    return {
      $or: [
        { createdBy: user._id },
        { assignedEmployeeId: user._id },
        ...(projectIds.length ? [{ projectId: { $in: projectIds } }] : []),
      ],
    };
  }
  return { assignedEmployeeId: user._id };
}

function populateTask(query) {
  return query
    .populate("assignedEmployeeId", "fullName email role")
    .populate("projectId", "name status teamId")
    .populate("comments.authorId", "fullName email role");
}

async function validateProjectAndAssignee(user, projectId, assignedEmployeeId) {
  const activeAssignee = await User.findOne({
    _id: assignedEmployeeId,
    isActive: { $ne: false },
  }).select("_id role");
  if (!activeAssignee) {
    return { status: 404, error: "Assigned user not found or inactive." };
  }

  if (projectId) {
    const project = await Project.findById(projectId).select("managerId createdBy teamId");
    if (!project) {
      return { status: 404, error: "Project not found." };
    }
    const canManageProject =
      user.role === "admin" ||
      project.managerId.equals(user._id) ||
      (project.createdBy && project.createdBy.equals(user._id));
    if (!canManageProject) {
      return { status: 403, error: "You can only assign tasks in projects you manage." };
    }

    const team = await Team.findById(project.teamId).select("leaderId memberIds");
    const inTeam =
      team &&
      (team.leaderId.equals(assignedEmployeeId) ||
        team.memberIds.some((id) => id.equals(assignedEmployeeId)));
    const isProjectManager = project.managerId.equals(assignedEmployeeId);

    if (!inTeam && !isProjectManager) {
      return {
        status: 400,
        error: "Assigned user must belong to the project's team or be its project manager.",
      };
    }
    return { ok: true };
  }

  if (user.role === "manager" && !user._id.equals(assignedEmployeeId) && activeAssignee.role !== "employee") {
    return { status: 404, error: "Assigned user not found." };
  }
  return { ok: true };
}

async function createTask(req, res, next) {
  const body = req.body;
  if (!isPlainObject(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  for (const [field, value] of Object.entries(body)) {
    if (!taskFields.includes(field)) {
      return res.status(400).json({ error: "Unknown task field." });
    }
    if (field === "projectId" && value === null) continue;
    if (typeof value !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  if (!mongoose.isObjectIdOrHexString(body.assignedEmployeeId)) {
    return res.status(400).json({ error: "Provide a valid assigned user ID." });
  }

  const rawProjectId = typeof body.projectId === "string" ? body.projectId.trim() : "";
  if (rawProjectId && !mongoose.isObjectIdOrHexString(rawProjectId)) {
    return res.status(400).json({ error: "Provide a valid project ID." });
  }

  if (!isValidIsoDate(body.dueDate)) {
    return res.status(400).json({ error: "Provide a valid date in YYYY-MM-DD format." });
  }

  const dueDate = parseIsoDate(body.dueDate);
  const projectId = rawProjectId || null;

  try {
    const task = new Task({
      ...body,
      projectId,
      dueDate,
      createdBy: req.user._id,
    });
    await task.validate();

    const check = await validateProjectAndAssignee(req.user, projectId, task.assignedEmployeeId);
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }

    await task.save();
    const populated = await populateTask(Task.findById(task._id));
    const recipients = await getTaskParticipantIds(populated, req.user._id);
    const teamId = populated.projectId?.teamId ?? null;
    await recordAndBroadcastActivity({
      type: "task_created",
      category: "task",
      message: `${req.user.fullName} created task "${populated.title}" assigned to ${populated.assignedEmployeeId?.fullName ?? "a member"}.`,
      performedBy: req.user._id,
      targetUser: populated.assignedEmployeeId?._id ?? null,
      targetTeam: teamId,
      targetProject: populated.projectId?._id ?? null,
      targetTask: populated._id,
      recipientIds: recipients,
      feedRooms: teamId ? [`team:${teamId}`] : [],
    });
    return res.status(201).json(populated);
  } catch (error) {
    return next(error);
  }
}

async function listTasks(req, res, next) {
  const params = req.query;
  const keys = Object.keys(params);
  const allowed = ["search", "status", "priority", "projectId", "assignedEmployeeId", "page", "limit"];
  if (keys.some((key) => !allowed.includes(key) || typeof params[key] !== "string")) {
    return res.status(400).json({ error: "Use each supported task query parameter only once." });
  }

  const {
    search = "",
    status = "",
    priority = "",
    projectId = "",
    assignedEmployeeId = "",
    page = "1",
    limit = "10",
  } = params;

  const term = search.trim();
  if (term.length > 100) {
    return res.status(400).json({ error: "Keep search within 100 characters." });
  }
  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Choose pending, in_progress, in_review, or completed." });
  }
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: "Choose low, medium, or high." });
  }
  if (projectId && !mongoose.isObjectIdOrHexString(projectId)) {
    return res.status(400).json({ error: "Invalid project filter ID." });
  }
  if (assignedEmployeeId && !mongoose.isObjectIdOrHexString(assignedEmployeeId)) {
    return res.status(400).json({ error: "Invalid assignee filter ID." });
  }

  const pagination = parsePagination(page, limit);
  if (!pagination) {
    return res.status(400).json({ error: "Use a positive page number and a limit from 1 to 100." });
  }

  try {
    const scope = await taskScope(req.user);
    const clauses = [scope];
    if (status) clauses.push({ status });
    if (priority) clauses.push({ priority });
    if (projectId) clauses.push({ projectId });
    if (assignedEmployeeId) clauses.push({ assignedEmployeeId });
    if (term) {
      const regex = new RegExp(escapeRegex(term), "i");
      clauses.push({ $or: [{ title: regex }, { description: regex }] });
    }
    const filter = clauses.length === 1 ? clauses[0] : { $and: clauses };

    const query = populateTask(Task.find(filter).sort({ dueDate: 1, _id: -1 }));
    if (!keys.length) {
      return res.status(200).json(await query);
    }

    const [tasks, total] = await Promise.all([
      query.skip(pagination.offset).limit(pagination.pageSize),
      Task.countDocuments(filter),
    ]);
    return res.status(200).json({
      tasks,
      page: pagination.pageNumber,
      limit: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    });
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
    const scope = await taskScope(req.user);
    const task = await populateTask(Task.findOne({ $and: [{ _id: id }, scope] }));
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
  if (!isPlainObject(body)) {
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
    if (field === "projectId" && body[field] === null) continue;
    if (typeof body[field] !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  const changes = { ...body };
  if (Object.hasOwn(changes, "dueDate")) {
    if (!isValidIsoDate(changes.dueDate)) {
      return res.status(400).json({ error: "Provide a valid date in YYYY-MM-DD format." });
    }
    changes.dueDate = parseIsoDate(changes.dueDate);
  }
  if (Object.hasOwn(changes, "projectId")) {
    const rawProjectId = typeof changes.projectId === "string" ? changes.projectId.trim() : "";
    if (rawProjectId && !mongoose.isObjectIdOrHexString(rawProjectId)) {
      return res.status(400).json({ error: "Provide a valid project ID." });
    }
    changes.projectId = rawProjectId || null;
  }
  if (Object.hasOwn(changes, "assignedEmployeeId") && !mongoose.isObjectIdOrHexString(changes.assignedEmployeeId)) {
    return res.status(400).json({ error: "Provide a valid assigned user ID." });
  }

  try {
    const scope = await taskScope(req.user);
    const existing = await Task.findOne({ $and: [{ _id: id }, scope] });
    if (!existing) {
      return res.status(404).json({ error: "Task not found." });
    }

    if (req.user.role !== "employee" && (Object.hasOwn(changes, "projectId") || Object.hasOwn(changes, "assignedEmployeeId"))) {
      const nextProjectId = Object.hasOwn(changes, "projectId") ? changes.projectId : existing.projectId;
      const nextAssigneeId = Object.hasOwn(changes, "assignedEmployeeId")
        ? changes.assignedEmployeeId
        : existing.assignedEmployeeId;
      const check = await validateProjectAndAssignee(req.user, nextProjectId, nextAssigneeId);
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
    }

    const prevAssigneeId = existing.assignedEmployeeId ? String(existing.assignedEmployeeId) : null;
    const prevStatus = existing.status;
    const prevPriority = existing.priority;
    const prevDueDate = existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : null;

    for (const [field, value] of Object.entries(changes)) {
      existing.set(field, value);
    }
    await existing.save();

    const populated = await populateTask(Task.findById(existing._id));
    const nextAssigneeId = populated.assignedEmployeeId?._id ? String(populated.assignedEmployeeId._id) : null;
    const nextDueDate = populated.dueDate ? populated.dueDate.toISOString().slice(0, 10) : null;
    const teamId = populated.projectId?.teamId ?? null;

    const recipients = await getTaskParticipantIds(populated, req.user._id);
    if (prevAssigneeId && prevAssigneeId !== String(req.user._id) && !recipients.includes(prevAssigneeId)) {
      recipients.push(prevAssigneeId);
    }

    const changeParts = [];
    if (prevStatus !== populated.status) changeParts.push(`status to ${populated.status.replace("_", " ")}`);
    if (prevPriority !== populated.priority) changeParts.push(`priority to ${populated.priority}`);
    if (prevDueDate !== nextDueDate) changeParts.push(`due date to ${nextDueDate}`);

    const assigneeChanged = prevAssigneeId !== nextAssigneeId;
    if (assigneeChanged) {
      await recordAndBroadcastActivity({
        type: "task_assigned",
        category: "task",
        message: `${req.user.fullName} assigned task "${populated.title}" to ${populated.assignedEmployeeId?.fullName ?? "a member"}.`,
        performedBy: req.user._id,
        targetUser: populated.assignedEmployeeId?._id ?? null,
        targetTeam: teamId,
        targetProject: populated.projectId?._id ?? null,
        targetTask: populated._id,
        recipientIds: recipients,
        feedRooms: teamId ? [`team:${teamId}`] : [],
      });
    }

    if (changeParts.length || !assigneeChanged) {
      const detail = changeParts.length ? ` (${changeParts.join(", ")})` : "";
      await recordAndBroadcastActivity({
        type: "task_updated",
        category: "task",
        message: `${req.user.fullName} updated task "${populated.title}"${detail}.`,
        performedBy: req.user._id,
        targetUser: populated.assignedEmployeeId?._id ?? null,
        targetTeam: teamId,
        targetProject: populated.projectId?._id ?? null,
        targetTask: populated._id,
        recipientIds: recipients,
        feedRooms: teamId ? [`team:${teamId}`] : [],
      });
    }

    return res.status(200).json(populated);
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
    const scope = await taskScope(req.user);
    const task = await Task.findOneAndDelete({ $and: [{ _id: id }, scope] }).populate(
      "projectId",
      "teamId"
    );
    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }
    logger.info("Workspace action", {
      actionType: "task_deleted",
      category: "task",
      performedBy: req.user.id,
      targetTask: id,
    });
    const io = getIO();
    if (io) {
      const rooms = ["admins", `user:${task.assignedEmployeeId}`];
      if (task.createdBy) rooms.push(`user:${task.createdBy}`);
      if (task.projectId?.teamId) rooms.push(`team:${task.projectId.teamId}`);
      io.to(rooms).emit("workspace:sync", { category: "task", targetTaskId: id });
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

async function addTaskComment(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid task ID." });
  }
  const body = req.body;
  if (!isPlainObject(body) || typeof body.text !== "string" || !body.text.trim()) {
    return res.status(400).json({ error: "Enter a comment message." });
  }
  const allowed = ["text"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    return res.status(400).json({ error: "Send only text for the comment." });
  }

  try {
    const scope = await taskScope(req.user);
    const task = await Task.findOne({ $and: [{ _id: id }, scope] });
    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    task.comments.push({
      authorId: req.user._id,
      text: body.text.trim(),
    });
    await task.save();

    const populated = await populateTask(Task.findById(task._id));
    const recipients = await getTaskParticipantIds(populated, req.user._id);
    const teamId = populated.projectId?.teamId ?? null;

    await recordAndBroadcastActivity({
      type: "task_comment_added",
      category: "comment",
      message: `${req.user.fullName} commented on task "${populated.title}".`,
      performedBy: req.user._id,
      targetUser: populated.assignedEmployeeId?._id ?? null,
      targetTeam: teamId,
      targetProject: populated.projectId?._id ?? null,
      targetTask: populated._id,
      recipientIds: recipients,
      feedRooms: teamId ? [`team:${teamId}`] : [],
    });

    const io = getIO();
    if (io) {
      const commentRooms = new Set([
        "admins",
        `user:${req.user._id}`,
        ...recipients.map((rid) => `user:${rid}`),
      ]);
      if (teamId) commentRooms.add(`team:${teamId}`);
      io.to(Array.from(commentRooms)).emit("task:comment", {
        taskId: String(populated._id),
        comments: populated.comments,
      });
    }

    return res.status(201).json(populated);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  deleteTask,
  addTaskComment,
  taskScope,
};
