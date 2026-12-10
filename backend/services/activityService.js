const Activity = require("../models/Activity");
const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const { getIO } = require("./socketService");
const logger = require("../config/logger");

function toIdString(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value._id) return String(value._id);
  return String(value);
}

function uniqueIds(values, excludeId) {
  const excluded = toIdString(excludeId);
  const set = new Set();
  for (const val of values) {
    const str = toIdString(val);
    if (str && str !== excluded) set.add(str);
  }
  return Array.from(set);
}

async function getAdminIds(excludeId) {
  const admins = await User.find({
    role: "admin",
    isActive: { $ne: false },
  }).select("_id");
  return uniqueIds(admins, excludeId);
}

async function getTeamParticipantIds(teamOrId, extraIds = [], excludeId = null) {
  let team = teamOrId;
  if (team && !team.leaderId && !team.memberIds) {
    team = await Team.findById(team).select("leaderId memberIds");
  }
  const ids = [...extraIds];
  if (team?.leaderId) ids.push(team.leaderId);
  if (Array.isArray(team?.memberIds)) ids.push(...team.memberIds);
  return uniqueIds(ids, excludeId);
}

async function getProjectParticipantIds(projectOrId, excludeId = null) {
  let project = projectOrId;
  if (project && !project.teamId && !project.managerId) {
    project = await Project.findById(project).select("managerId teamId");
  }
  if (!project) return [];
  const teamIds = await getTeamParticipantIds(project.teamId, [project.managerId], excludeId);
  return teamIds;
}

async function getTaskParticipantIds(task, excludeId = null) {
  if (!task) return [];
  const base = [task.createdBy, task.assignedEmployeeId];
  if (task.projectId) {
    const projUsers = await getProjectParticipantIds(task.projectId, excludeId);
    base.push(...projUsers);
  }
  return uniqueIds(base, excludeId);
}

async function recordAndBroadcastActivity({
  type,
  category,
  message,
  performedBy,
  targetUser = null,
  targetTeam = null,
  targetProject = null,
  targetTask = null,
  recipientIds = [],
  feedRooms = [],
}) {
  try {
    const candidateIds = uniqueIds(recipientIds, performedBy);
    let activeRecipientIds = [];
    if (candidateIds.length) {
      const activeUsers = await User.find({
        _id: { $in: candidateIds },
        isActive: { $ne: false },
      }).select("_id");
      activeRecipientIds = activeUsers.map((u) => u._id);
    }

    const activity = await Activity.create({
      type,
      category,
      message,
      performedBy,
      targetUser,
      targetTeam,
      targetProject,
      targetTask,
      recipientIds: activeRecipientIds,
      readBy: [],
    });

    await activity.populate([
      { path: "performedBy", select: "fullName email role" },
      { path: "targetUser", select: "fullName email" },
      { path: "targetTeam", select: "name" },
      { path: "targetProject", select: "name" },
      { path: "targetTask", select: "title" },
    ]);

    logger.info("Workspace action", {
      actionType: type,
      category,
      details: message,
      performedBy: toIdString(performedBy),
      targetUser: toIdString(targetUser),
      targetTeam: toIdString(targetTeam),
      targetProject: toIdString(targetProject),
      targetTask: toIdString(targetTask),
      recipientCount: activeRecipientIds.length,
    });

    const io = getIO();
    if (!io) return activity;

    const payload = activity.toObject();

    // Emit targeted notification once per recipient via personal room
    if (activeRecipientIds.length) {
      const userRooms = activeRecipientIds.map((id) => `user:${id}`);
      io.to(userRooms).emit("notification:new", { ...payload, isRead: false });
    }

    // Emit live activity feed update to relevant rooms + performer + admins
    const rooms = new Set(feedRooms);
    rooms.add("admins");
    const performerId = toIdString(performedBy);
    if (performerId) rooms.add(`user:${performerId}`);
    if (targetTeam) rooms.add(`team:${toIdString(targetTeam)}`);
    for (const id of activeRecipientIds) {
      rooms.add(`user:${id}`);
    }

    if (rooms.size) {
      io.to(Array.from(rooms)).emit("activity:new", payload);
    }

    return activity;
  } catch (error) {
    logger.error("Failed to record activity", { error: error.message, type, category });
    return null;
  }
}

module.exports = {
  getAdminIds,
  getTeamParticipantIds,
  getProjectParticipantIds,
  getTaskParticipantIds,
  recordAndBroadcastActivity,
};
