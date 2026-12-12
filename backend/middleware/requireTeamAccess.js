const mongoose = require("mongoose");
const Team = require("../models/Team");

function requireTeamAccess(source) {
  if (source !== "body" && source !== "query") {
    throw new TypeError('Team ID source must be "body" or "query".');
  }

  return async function checkTeamAccess(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: "Sign in to continue." });
    }

    const teamId = req[source]?.teamId;

    if (!mongoose.isObjectIdOrHexString(teamId)) {
      return res.status(400).json({ error: "Select a valid team." });
    }

    try {
      const team = await Team.findById(teamId).select("leaderId memberIds");

      if (!team) {
        return res.status(404).json({ error: "Team not found." });
      }

      const isTeamLeader = team.leaderId.equals(req.user._id);
      const isTeamMember = team.memberIds.some((id) => id.equals(req.user._id));

      if (req.user.role !== "admin" && !isTeamLeader && !isTeamMember) {
        return res.status(403).json({
          error: "You don't have access to this team's documents.",
        });
      }

      req.documentTenantId = team._id;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = requireTeamAccess;