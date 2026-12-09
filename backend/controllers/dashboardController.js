const User = require("../models/User");
const Team = require("../models/Team");
const Project = require("../models/Project");
const Task = require("../models/Task");
const { visibleProjectsFilter, attachProgress } = require("./projectController");
const { taskScope } = require("./taskController");

async function getDashboard(req, res, next) {
  try {
    const user = req.user;
    const isAdmin = user.role === "admin";

    const teamFilter = isAdmin ? {} : { $or: [{ leaderId: user._id }, { memberIds: user._id }] };
    const [projectFilter, tScope] = await Promise.all([
      visibleProjectsFilter(user),
      taskScope(user),
    ]);

    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const [
      totalUsers,
      activeUsers,
      totalTeams,
      projects,
      taskStatusRows,
      assignedToMe,
      overdueTasks,
      recentTasks,
    ] = await Promise.all([
      isAdmin ? User.countDocuments({}) : Promise.resolve(null),
      isAdmin ? User.countDocuments({ isActive: { $ne: false } }) : Promise.resolve(null),
      Team.countDocuments(teamFilter),
      Project.find(projectFilter)
        .sort({ updatedAt: -1 })
        .populate("managerId", "fullName")
        .populate("teamId", "name"),
      Task.aggregate([
        { $match: tScope },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Task.countDocuments({
        $and: [tScope, { assignedEmployeeId: user._id }],
      }),
      Task.countDocuments({
        $and: [
          tScope,
          { status: { $ne: "completed" } },
          { dueDate: { $lt: todayStart } },
        ],
      }),
      Task.find(tScope)
        .sort({ dueDate: 1, _id: -1 })
        .limit(8)
        .populate("assignedEmployeeId", "fullName")
        .populate("projectId", "name"),
    ]);

    const projectsWithProgress = await attachProgress(projects);

    const projectSummary = {
      total: projectsWithProgress.length,
      planning: 0,
      active: 0,
      onHold: 0,
      completed: 0,
    };
    for (const project of projectsWithProgress) {
      if (project.status === "planning") projectSummary.planning += 1;
      else if (project.status === "active") projectSummary.active += 1;
      else if (project.status === "on_hold") projectSummary.onHold += 1;
      else if (project.status === "completed") projectSummary.completed += 1;
    }

    const taskCounts = {
      pending: 0,
      in_progress: 0,
      in_review: 0,
      completed: 0,
    };
    for (const row of taskStatusRows) {
      if (Object.hasOwn(taskCounts, row._id)) {
        taskCounts[row._id] = row.count;
      }
    }
    const totalTasks =
      taskCounts.pending +
      taskCounts.in_progress +
      taskCounts.in_review +
      taskCounts.completed;

    return res.json({
      role: user.role,
      ...(isAdmin
        ? {
            users: {
              total: totalUsers,
              active: activeUsers,
              inactive: totalUsers - activeUsers,
            },
          }
        : {}),
      teams: { total: totalTeams },
      projects: projectSummary,
      tasks: {
        total: totalTasks,
        pending: taskCounts.pending,
        inProgress: taskCounts.in_progress,
        inReview: taskCounts.in_review,
        completed: taskCounts.completed,
        assigned: assignedToMe,
        overdue: overdueTasks,
      },
      projectProgress: projectsWithProgress.map((p) => ({
        _id: p._id,
        name: p.name,
        status: p.status,
        startDate: p.startDate,
        endDate: p.endDate,
        managerName: p.managerId?.fullName ?? "Unassigned",
        teamName: p.teamId?.name ?? "Unassigned",
        progress: p.progress,
      })),
      recentTasks,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboard };
