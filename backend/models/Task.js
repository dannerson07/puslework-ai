const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    title: {
      type: String,
      required: [true, "Enter a task title."],
      trim: true,
      minlength: [5, "Task title must be at least 5 characters."],
    },
    description: {
      type: String,
      required: [true, "Enter a brief task description."],
      trim: true,
    },
    assignedEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Select an employee."],
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
      required: true,
    },
    dueDate: {
      type: Date,
      required: [true, "Choose a due date."],
    },
    status: {
      type: String,
      enum: ["pending", "in_progress", "in_review", "completed"],
      default: "pending",
      required: true,
    },
    comments: {
      type: [
        new mongoose.Schema(
          {
            authorId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "User",
              required: true,
            },
            text: {
              type: String,
              required: [true, "Enter a comment."],
              trim: true,
              maxlength: [1000, "Keep comments within 1000 characters."],
            },
          },
          { timestamps: { createdAt: true, updatedAt: false } }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Task", taskSchema);
