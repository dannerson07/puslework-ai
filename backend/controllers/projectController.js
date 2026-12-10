const mongoose = require("mongoose");
const Project = require("../models/Project");
const Team = require("../models/Team");
const Task = require("../models/Task");
const {
  getProjectParticipantIds,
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

const PROJECT_FIELDS = [
  "name",
  "description",
  "startDate",
  "endDate",
  "managerId",
  "teamId",
  "status",
];
const VALID_STATUSES = ["planning", "active", "on_hold", "completed"];

async function getUserTeamIds(userId) {
  const teams = await Team.find({
    $or: [{ leaderId: userId }, { memberIds: userId }],
  }).select("_id");
  return teams.map((t) => t._id);
}

async function visibleProjectsFilter(user) {
  if (user.role === "admin") return {};
  const teamIds = await getUserTeamIds(user._id);
  if (user.role === "manager") {
    return {
      $or: [
        { managerId: user._id },
        { createdBy: user._id },
        ...(teamIds.length ? [{ teamId: { $in: teamIds } }] : []),
      ],
    };
  }
  const assignedProjectIds = await Task.distinct("projectId", {
    assignedEmployeeId: user._id,
    projectId: { $ne: null },
  });
  const clauses = [];
  if (teamIds.length) clauses.push({ teamId: { $in: teamIds } });
  if (assignedProjectIds.length) clauses.push({ _id: { $in: assignedProjectIds } });
  return clauses.length ? { $or: clauses } : { _id: null };
}

function manageProjectsFilter(user) {
  if (user.role === "admin") return {};
  return { $or: [{ managerId: user._id }, { createdBy: user._id }] };
}

function populateProject(query) {
  return query
    .populate("managerId", "fullName email role isActive")
    .populate({
      path: "teamId",
      select: "name leaderId memberIds",
      populate: [
        { path: "leaderId", select: "fullName email role" },
        { path: "memberIds", select: "fullName email role" },
      ],
    });
}

async function attachProgress(projects) {
  if (!projects.length) return [];
  const ids = projects.map((p) => p._id);
  const stats = await Task.aggregate([
    { $match: { projectId: { $in: ids } } },
    {
      $group: {
        _id: "$projectId",
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        inReviewTasks: {
          $sum: { $cond: [{ $eq: ["$status", "in_review"] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] },
        },
        pendingTasks: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
      },
    },
  ]);

  const byProject = new Map(stats.map((row) => [String(row._id), row]));
  return projects.map((doc) => {
    const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
    const row = byProject.get(String(obj._id));
    const totalTasks = row?.totalTasks ?? 0;
    const completedTasks = row?.completedTasks ?? 0;
    const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    return {
      ...obj,
      progress: {
        totalTasks,
        completedTasks,
        inReviewTasks: row?.inReviewTasks ?? 0,
        inProgressTasks: row?.inProgressTasks ?? 0,
        pendingTasks: row?.pendingTasks ?? 0,
        percentage,
      },
    };
  });
}

async function createProject(req, res, next) {
  const body = req.body;
  if (!isPlainObject(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  for (const [field, value] of Object.entries(body)) {
    if (!PROJECT_FIELDS.includes(field)) {
      return res.status(400).json({ error: "Unknown project field." });
    }
    if (typeof value !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  if (!isValidIsoDate(body.startDate)) {
    return res.status(400).json({ error: "Provide a valid startDate in YYYY-MM-DD format." });
  }
  if (!isValidIsoDate(body.endDate)) {
    return res.status(400).json({ error: "Provide a valid endDate in YYYY-MM-DD format." });
  }

  const managerId = body.managerId || (req.user.role === "manager" ? req.user.id : "");
  if (!mongoose.isObjectIdOrHexString(managerId)) {
    return res.status(400).json({ error: "Provide a valid project manager ID." });
  }
  if (!mongoose.isObjectIdOrHexString(body.teamId)) {
    return res.status(400).json({ error: "Provide a valid team ID." });
  }

  try {
    const project = new Project({
      name: body.name,
      description: body.description,
      startDate: parseIsoDate(body.startDate),
      endDate: parseIsoDate(body.endDate),
      managerId,
      teamId: body.teamId,
      status: body.status || "planning",
      createdBy: req.user._id,
    });
    await project.save();
    const populated = await populateProject(Project.findById(project._id));
    const [withProgress] = await attachProgress([populated]);
    const recipients = await getProjectParticipantIds(populated, req.user._id);
    await recordAndBroadcastActivity({
      type: "project_created",
      category: "project",
      message: `${req.user.fullName} created project "${project.name}".`,
      performedBy: req.user._id,
      targetTeam: project.teamId,
      targetProject: project._id,
      recipientIds: recipients,
      feedRooms: [`team:${project.teamId}`],
    });
    return res.status(201).json(withProgress);
  } catch (error) {
    return next(error);
  }
}

async function listProjects(req, res, next) {
  const params = req.query;
  const keys = Object.keys(params);
  const allowed = ["search", "status", "teamId", "managerId", "page", "limit"];
  if (keys.some((key) => !allowed.includes(key) || typeof params[key] !== "string")) {
    return res.status(400).json({ error: "Use each supported project query parameter only once." });
  }

  const {
    search = "",
    status = "",
    teamId = "",
    managerId = "",
    page = "1",
    limit = "10",
  } = params;

  const term = search.trim();
  if (term.length > 100) {
    return res.status(400).json({ error: "Keep search within 100 characters." });
  }
  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Choose planning, active, on_hold, or completed." });
  }
  if (teamId && !mongoose.isObjectIdOrHexString(teamId)) {
    return res.status(400).json({ error: "Invalid team filter ID." });
  }
  if (managerId && !mongoose.isObjectIdOrHexString(managerId)) {
    return res.status(400).json({ error: "Invalid manager filter ID." });
  }
  const pagination = parsePagination(page, limit);
  if (!pagination) {
    return res.status(400).json({ error: "Use a positive page number and a limit from 1 to 100." });
  }

  try {
    const scope = await visibleProjectsFilter(req.user);
    const clauses = [scope];
    if (status) clauses.push({ status });
    if (teamId) clauses.push({ teamId });
    if (managerId) clauses.push({ managerId });
    if (term) {
      const regex = new RegExp(escapeRegex(term), "i");
      clauses.push({ $or: [{ name: regex }, { description: regex }] });
    }
    const filter = clauses.length === 1 ? clauses[0] : { $and: clauses };

    const baseQuery = populateProject(Project.find(filter).sort({ createdAt: -1, _id: -1 }));
    if (!keys.length) {
      const projects = await baseQuery;
      return res.json(await attachProgress(projects));
    }

    const [projects, total] = await Promise.all([
      baseQuery.skip(pagination.offset).limit(pagination.pageSize),
      Project.countDocuments(filter),
    ]);
    return res.json({
      projects: await attachProgress(projects),
      page: pagination.pageNumber,
      limit: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    });
  } catch (error) {
    return next(error);
  }
}

async function getProjectById(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid project ID." });
  }

  try {
    const scope = await visibleProjectsFilter(req.user);
    const project = await populateProject(
      Project.findOne({ $and: [{ _id: id }, scope] })
    );
    if (!project) {
      return res.status(404).json({ error: "Project not found." });
    }

    const [withProgress] = await attachProgress([project]);
    const taskFilter =
      req.user.role === "employee"
        ? { projectId: id, assignedEmployeeId: req.user._id }
        : { projectId: id };
    const tasks = await Task.find(taskFilter)
      .sort({ dueDate: 1, _id: -1 })
      .populate("assignedEmployeeId", "fullName email");

    return res.json({ ...withProgress, tasks });
  } catch (error) {
    return next(error);
  }
}

async function updateProject(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid project ID." });
  }

  const body = req.body;
  if (!isPlainObject(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const fields = Object.keys(body);
  if (!fields.length) {
    return res.status(400).json({ error: "Provide at least one field to update." });
  }
  for (const field of fields) {
    if (!PROJECT_FIELDS.includes(field)) {
      return res.status(400).json({ error: "Unknown project field." });
    }
    if (typeof body[field] !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  const changes = { ...body };
  if (Object.hasOwn(changes, "startDate")) {
    if (!isValidIsoDate(changes.startDate)) {
      return res.status(400).json({ error: "Provide a valid startDate in YYYY-MM-DD format." });
    }
    changes.startDate = parseIsoDate(changes.startDate);
  }
  if (Object.hasOwn(changes, "endDate")) {
    if (!isValidIsoDate(changes.endDate)) {
      return res.status(400).json({ error: "Provide a valid endDate in YYYY-MM-DD format." });
    }
    changes.endDate = parseIsoDate(changes.endDate);
  }
  if (Object.hasOwn(changes, "managerId") && !mongoose.isObjectIdOrHexString(changes.managerId)) {
    return res.status(400).json({ error: "Provide a valid project manager ID." });
  }
  if (Object.hasOwn(changes, "teamId") && !mongoose.isObjectIdOrHexString(changes.teamId)) {
    return res.status(400).json({ error: "Provide a valid team ID." });
  }

  try {
    const project = await Project.findOne({ _id: id, ...manageProjectsFilter(req.user) });
    if (!project) {
      return res.status(404).json({ error: "Project not found." });
    }

    const previousStatus = project.status;
    const previousTeamId = project.teamId;
    for (const [field, value] of Object.entries(changes)) {
      project.set(field, value);
    }
    await project.save();
    const populated = await populateProject(Project.findById(project._id));
    const [withProgress] = await attachProgress([populated]);

    const statusChanged = previousStatus !== project.status;
    const recipients = await getProjectParticipantIds(populated, req.user._id);
    const feedRooms = [`team:${project.teamId}`];
    if (previousTeamId && !previousTeamId.equals(project.teamId)) {
      feedRooms.push(`team:${previousTeamId}`);
    }
    await recordAndBroadcastActivity({
      type: statusChanged ? "project_status_changed" : "project_updated",
      category: "project",
      message: statusChanged
        ? `${req.user.fullName} changed project "${project.name}" status to ${project.status.replace("_", " ")}.`
        : `${req.user.fullName} updated project "${project.name}".`,
      performedBy: req.user._id,
      targetTeam: project.teamId,
      targetProject: project._id,
      recipientIds: recipients,
      feedRooms,
    });
    return res.json(withProgress);
  } catch (error) {
    return next(error);
  }
}

async function deleteProject(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid project ID." });
  }

  try {
    const project = await Project.findOneAndDelete({ _id: id, ...manageProjectsFilter(req.user) });
    if (!project) {
      return res.status(404).json({ error: "Project not found." });
    }
    await Task.updateMany({ projectId: id }, { $set: { projectId: null } });
    logger.info("Workspace action", {
      actionType: "project_deleted",
      category: "project",
      performedBy: req.user.id,
      targetProject: id,
    });
    const io = getIO();
    if (io) {
      io.to(["admins", `team:${project.teamId}`]).emit("workspace:sync", {
        category: "project",
        targetProjectId: id,
      });
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  deleteProject,
  visibleProjectsFilter,
  attachProgress,
};
