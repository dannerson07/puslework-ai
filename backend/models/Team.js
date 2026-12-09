const mongoose = require("mongoose");
const User = require("./User");

const userReference = { type: mongoose.Schema.Types.ObjectId, ref: "User" };

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Enter a team name."], trim: true },
    leaderId: {
      ...userReference,
      required: [true, "Select a team leader."],
      validate: {
        validator: async (id) => Boolean(await User.exists({ _id: id, isActive: { $ne: false } })),
        message: "Choose an active user as team leader.",
      },
    },
    memberIds: {
      type: [{ ...userReference, required: true }],
      default: [],
      required: true,
      validate: [
        {
          validator: (ids) => new Set(ids.map(String)).size === ids.length,
          message: "An employee can appear only once in a team.",
        },
        {
          validator: async (ids) => {
            if (!ids.length) return true;
            const count = await User.countDocuments({
              _id: { $in: ids },
              role: "employee",
              isActive: { $ne: false },
            });
            return count === new Set(ids.map(String)).size;
          },
          message: "Choose existing, active employees as team members.",
        },
      ],
    },
  },
  { timestamps: true, optimisticConcurrency: true }
);

teamSchema.pre("validate", function () {
  if (this.leaderId && this.memberIds?.some((id) => this.leaderId.equals(id))) {
    this.invalidate("memberIds", "The leader is already part of the team.");
  }
});

module.exports = mongoose.model("Team", teamSchema);
