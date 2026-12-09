const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "user_created",
        "user_updated",
        "user_activated",
        "user_deactivated",
        "user_role_updated",
        "team_created",
        "team_updated",
        "team_member_added",
        "team_member_removed",
        "project_created",
        "project_updated",
        "project_status_changed",
        "task_created",
        "task_assigned",
        "task_updated",
        "task_comment_added",
      ],
    },
    category: {
      type: String,
      required: true,
      enum: ["admin", "team", "project", "task", "comment"],
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    targetTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },
    targetProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    targetTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null,
    },
    recipientIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    readBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ recipientIds: 1, createdAt: -1 });
activitySchema.index({ targetTeam: 1, createdAt: -1 });

module.exports = mongoose.model("Activity", activitySchema);
