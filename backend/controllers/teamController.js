const mongoose = require("mongoose");
const Team = require("../models/Team");
const User = require("../models/User");
const { getTeamParticipantIds, recordAndBroadcastActivity } = require("../services/activityService");
const { getIO, syncUserRooms } = require("../services/socketService");
const logger = require("../config/logger");

const TEAM_POPULATE = "fullName email role isActive";

function visibleTeams(user) {
  if (user.role === "admin") return {};
  return { $or: [{ leaderId: user._id }, { memberIds: user._id }] };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function populateTeam(query) {
  return query.populate("leaderId memberIds", TEAM_POPULATE);
}

async function createTeam(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }
  const allowed = ["name", "leaderId", "memberIds"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    return res.status(400).json({ error: "Only name, leaderId, and memberIds are allowed." });
  }
  const { name, leaderId, memberIds = [] } = body;
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Enter a team name." });
  }
  if (!mongoose.isObjectIdOrHexString(leaderId)) {
    return res.status(400).json({ error: "Provide a valid leader ID." });
  }
  if (!Array.isArray(memberIds) || !memberIds.every((id) => mongoose.isObjectIdOrHexString(id))) {
    return res.status(400).json({ error: "Send memberIds as an array of valid user IDs." });
  }

  try {
    const team = await Team.create({ name, leaderId, memberIds });
    await team.populate("leaderId memberIds", TEAM_POPULATE);
    const affectedIds = [team.leaderId?._id, ...team.memberIds.map((m) => m._id)].filter(Boolean);
    await Promise.all(affectedIds.map((id) => syncUserRooms(id)));
    const recipients = await getTeamParticipantIds(team, [], req.user._id);
    await recordAndBroadcastActivity({
      type: "team_created",
      category: "team",
      message: `${req.user.fullName} created team "${team.name}".`,
      performedBy: req.user._id,
      targetTeam: team._id,
      recipientIds: recipients,
      feedRooms: [`team:${team._id}`],
    });
    return res.status(201).json(team);
  } catch (error) {
    return next(error);
  }
}

async function listTeams(req, res, next) {
  const params = req.query;
  const keys = Object.keys(params);
  const allowed = ["search", "page", "limit"];
  if (keys.some((key) => !allowed.includes(key) || typeof params[key] !== "string")) {
    return res.status(400).json({ error: "Use each supported team query parameter only once." });
  }

  const { search = "", page = "1", limit = "10" } = params;
  const term = search.trim();
  if (term.length > 100) {
    return res.status(400).json({ error: "Keep search within 100 characters." });
  }

  const pageNumber = Number(page);
  const pageSize = Number(limit);
  const offset = (pageNumber - 1) * pageSize;
  if (
    !/^[1-9]\d*$/.test(page) ||
    !/^[1-9]\d*$/.test(limit) ||
    !Number.isSafeInteger(pageNumber) ||
    !Number.isSafeInteger(offset) ||
    pageSize > 100
  ) {
    return res.status(400).json({ error: "Use a positive page number and a limit from 1 to 100." });
  }

  const filter = { ...visibleTeams(req.user) };
  if (term) {
    filter.name = new RegExp(escapeRegex(term), "i");
  }

  try {
    const query = populateTeam(Team.find(filter).sort({ name: 1, _id: 1 }));
    if (!keys.length) {
      return res.json(await query);
    }
    const [teams, total] = await Promise.all([
      query.skip(offset).limit(pageSize),
      Team.countDocuments(filter),
    ]);
    return res.json({
      teams,
      page: pageNumber,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    return next(error);
  }
}

async function getTeamById(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid team ID." });
  }
  try {
    const team = await populateTeam(Team.findOne({ _id: id, ...visibleTeams(req.user) }));
    if (!team) return res.status(404).json({ error: "Team not found." });
    return res.json(team);
  } catch (error) {
    return next(error);
  }
}

async function updateTeam(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid team ID." });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }

  const fields = Object.keys(body);
  const allowed = ["name", "leaderId", "memberIds"];
  if (!fields.length) {
    return res.status(400).json({ error: "Provide at least one field to update." });
  }
  if (fields.some((key) => !allowed.includes(key))) {
    return res.status(400).json({ error: "Only name, leaderId, and memberIds can be updated." });
  }

  if (Object.hasOwn(body, "name") && (typeof body.name !== "string" || !body.name.trim())) {
    return res.status(400).json({ error: "Enter a team name." });
  }
  if (Object.hasOwn(body, "leaderId") && !mongoose.isObjectIdOrHexString(body.leaderId)) {
    return res.status(400).json({ error: "Provide a valid leader ID." });
  }
  if (
    Object.hasOwn(body, "memberIds") &&
    (!Array.isArray(body.memberIds) || !body.memberIds.every((m) => mongoose.isObjectIdOrHexString(m)))
  ) {
    return res.status(400).json({ error: "Send memberIds as an array of valid user IDs." });
  }

  try {
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ error: "Team not found." });

    const previousIds = [team.leaderId, ...team.memberIds].map(String);
    for (const field of fields) {
      team.set(field, body[field]);
    }
    await team.save();
    await team.populate("leaderId memberIds", TEAM_POPULATE);

    const nextIds = [team.leaderId?._id, ...team.memberIds.map((m) => m._id)].filter(Boolean).map(String);
    const allSyncIds = Array.from(new Set([...previousIds, ...nextIds]));
    await Promise.all(allSyncIds.map((userId) => syncUserRooms(userId)));

    const recipients = await getTeamParticipantIds(team, previousIds, req.user._id);
    await recordAndBroadcastActivity({
      type: "team_updated",
      category: "team",
      message: `${req.user.fullName} updated team "${team.name}".`,
      performedBy: req.user._id,
      targetTeam: team._id,
      recipientIds: recipients,
      feedRooms: [`team:${team._id}`],
    });
    return res.json(team);
  } catch (error) {
    return next(error);
  }
}

async function addTeamMember(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid team ID." });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Send a JSON object." });
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || !keys.includes("employeeId")) {
    return res.status(400).json({ error: "Send only employeeId." });
  }
  const { employeeId } = body;
  if (!mongoose.isObjectIdOrHexString(employeeId)) {
    return res.status(400).json({ error: "Provide a valid employee ID." });
  }

  try {
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ error: "Team not found." });

    if (team.leaderId.equals(employeeId)) {
      return res.status(400).json({ error: "The leader is already part of the team." });
    }
    if (team.memberIds.some((memberId) => memberId.equals(employeeId))) {
      return res.status(400).json({ error: "An employee can appear only once in a team." });
    }

    team.memberIds.push(employeeId);
    await team.save();
    await team.populate("leaderId memberIds", TEAM_POPULATE);
    await syncUserRooms(employeeId);

    const addedUser = team.memberIds.find((m) => m._id.equals(employeeId));
    const recipients = await getTeamParticipantIds(team, [employeeId], req.user._id);
    await recordAndBroadcastActivity({
      type: "team_member_added",
      category: "team",
      message: `${req.user.fullName} added ${addedUser?.fullName ?? "a member"} to team "${team.name}".`,
      performedBy: req.user._id,
      targetUser: employeeId,
      targetTeam: team._id,
      recipientIds: recipients,
      feedRooms: [`team:${team._id}`],
    });
    return res.json(team);
  } catch (error) {
    return next(error);
  }
}

async function removeTeamMember(req, res, next) {
  const { id, memberId } = req.params;
  if (!mongoose.isObjectIdOrHexString(id) || !mongoose.isObjectIdOrHexString(memberId)) {
    return res.status(400).json({ error: "Invalid team or member ID." });
  }

  try {
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ error: "Team not found." });

    const beforeCount = team.memberIds.length;
    team.memberIds = team.memberIds.filter((existingId) => !existingId.equals(memberId));
    if (team.memberIds.length === beforeCount) {
      return res.status(404).json({ error: "Employee is not a member of this team." });
    }

    await team.save();
    await team.populate("leaderId memberIds", TEAM_POPULATE);
    await syncUserRooms(memberId);

    const removedUser = await User.findById(memberId).select("fullName");
    const recipients = await getTeamParticipantIds(team, [memberId], req.user._id);
    await recordAndBroadcastActivity({
      type: "team_member_removed",
      category: "team",
      message: `${req.user.fullName} removed ${removedUser?.fullName ?? "a member"} from team "${team.name}".`,
      performedBy: req.user._id,
      targetUser: memberId,
      targetTeam: team._id,
      recipientIds: recipients,
      feedRooms: [`team:${team._id}`],
    });
    return res.json(team);
  } catch (error) {
    return next(error);
  }
}

async function deleteTeam(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid team ID." });
  }

  try {
    const Project = mongoose.models.Project;
    if (Project && (await Project.exists({ teamId: id }))) {
      return res.status(409).json({
        error: "This team is assigned to one or more projects. Reassign or delete those projects first.",
      });
    }

    const deletedTeam = await Team.findByIdAndDelete(id).select("leaderId memberIds");
    if (!deletedTeam) {
      return res.status(404).json({ error: "Team not found." });
    }
    logger.info("Workspace action", {
      actionType: "team_deleted",
      category: "team",
      performedBy: req.user.id,
      targetTeam: id,
    });
    const io = getIO();
    if (io) {
      io.to(["admins", `team:${id}`]).emit("workspace:sync", { category: "team", targetTeamId: id });
    }
    const affectedIds = [deletedTeam.leaderId, ...(deletedTeam.memberIds || [])].filter(Boolean);
    await Promise.all(affectedIds.map((uid) => syncUserRooms(uid)));
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createTeam,
  listTeams,
  getTeamById,
  updateTeam,
  addTeamMember,
  removeTeamMember,
  deleteTeam,
};
