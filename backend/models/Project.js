const mongoose = require("mongoose");
const User = require("./User");
const Team = require("./Team");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Enter a project name."],
      trim: true,
      minlength: [3, "Project name must be at least 3 characters."],
    },
    description: {
      type: String,
      required: [true, "Enter a project description."],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, "Choose a start date."],
    },
    endDate: {
      type: Date,
      required: [true, "Choose an end date."],
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Select a project manager."],
      validate: {
        validator: async (id) =>
          Boolean(
            await User.exists({
              _id: id,
              role: { $in: ["manager", "admin"] },
              isActive: { $ne: false },
            })
          ),
        message: "Choose an active manager or admin as project manager.",
      },
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: [true, "Select a team."],
      validate: {
        validator: async (id) => Boolean(await Team.exists({ _id: id })),
        message: "Choose an existing team.",
      },
    },
    status: {
      type: String,
      enum: {
        values: ["planning", "active", "on_hold", "completed"],
        message: "Choose Planning, Active, On Hold, or Completed.",
      },
      default: "planning",
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

projectSchema.pre("validate", function () {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate("endDate", "End date cannot be earlier than start date.");
  }
});

module.exports = mongoose.model("Project", projectSchema);
