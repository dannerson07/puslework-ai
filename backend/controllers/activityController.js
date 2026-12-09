const mongoose = require("mongoose");
const Activity = require("../models/Activity");
const Team = require("../models/Team");

const POPULATE_FIELDS = [
  { path: "performedBy", select: "fullName email role" },
  { path: "targetUser", select: "fullName email" },
  { path: "targetTeam", select: "name" },
  { path: "targetProject", select: "name" },
  { path: "targetTask", select: "title" },
];

async function listActivities(req, res, next) {
  const { category = "", limit = "25" } = req.query;
  const parsedLimit = Number(limit);
  if (!/^[1-9]\d*$/.test(String(limit)) || !Number.isSafeInteger(parsedLimit) || parsedLimit > 50) {
    return res.status(400).json({ error: "Use a limit between 1 and 50." });
  }
  if (category && !["admin", "team", "project", "task", "comment"].includes(category)) {
    return res.status(400).json({ error: "Invalid activity category." });
  }

  try {
    const clauses = [];
    if (req.user.role !== "admin") {
      const teams = await Team.find({
        $or: [{ leaderId: req.user._id }, { memberIds: req.user._id }],
      }).select("_id");
      const teamIds = teams.map((t) => t._id);
      clauses.push({
        $or: [
          { performedBy: req.user._id },
          { recipientIds: req.user._id },
          { targetUser: req.user._id },
          ...(teamIds.length ? [{ targetTeam: { $in: teamIds } }] : []),
        ],
      });
    }
    if (category) clauses.push({ category });
    const filter = clauses.length === 0 ? {} : clauses.length === 1 ? clauses[0] : { $and: clauses };

    const activities = await Activity.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(parsedLimit)
      .populate(POPULATE_FIELDS);

    return res.json({ activities });
  } catch (error) {
    return next(error);
  }
}

async function listNotifications(req, res, next) {
  const { unreadOnly = "", limit = "30" } = req.query;
  const parsedLimit = Number(limit);
  if (!/^[1-9]\d*$/.test(String(limit)) || !Number.isSafeInteger(parsedLimit) || parsedLimit > 50) {
    return res.status(400).json({ error: "Use a limit between 1 and 50." });
  }

  try {
    const baseFilter = { recipientIds: req.user._id };
    const queryFilter =
      unreadOnly === "true"
        ? { ...baseFilter, readBy: { $ne: req.user._id } }
        : baseFilter;

    const [items, unreadCount] = await Promise.all([
      Activity.find(queryFilter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(parsedLimit)
        .populate(POPULATE_FIELDS),
      Activity.countDocuments({
        recipientIds: req.user._id,
        readBy: { $ne: req.user._id },
      }),
    ]);

    const notifications = items.map((doc) => {
      const obj = doc.toObject();
      return {
        ...obj,
        isRead: doc.readBy.some((id) => id.equals(req.user._id)),
      };
    });

    return res.json({ notifications, unreadCount });
  } catch (error) {
    return next(error);
  }
}

async function markNotificationRead(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid notification ID." });
  }

  try {
    const updated = await Activity.findOneAndUpdate(
      { _id: id, recipientIds: req.user._id },
      { $addToSet: { readBy: req.user._id } },
      { returnDocument: "after" }
    ).populate(POPULATE_FIELDS);

    if (!updated) {
      return res.status(404).json({ error: "Notification not found." });
    }

    return res.json({ ...updated.toObject(), isRead: true });
  } catch (error) {
    return next(error);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await Activity.updateMany(
      { recipientIds: req.user._id, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );
    return res.json({ unreadCount: 0 });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listActivities,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
