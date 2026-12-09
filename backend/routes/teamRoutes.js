const express = require("express");
const {
  createTeam,
  listTeams,
  getTeamById,
  updateTeam,
  addTeamMember,
  removeTeamMember,
  deleteTeam,
} = require("../controllers/teamController");
const requireAuth = require("../middleware/requireAuth");
const allowRoles = require("../middleware/allowRoles");

const router = express.Router();
router.use(requireAuth);

router.post("/", allowRoles("admin"), createTeam);
router.get("/", listTeams);
router.get("/:id", getTeamById);
router.put("/:id", allowRoles("admin"), updateTeam);
router.post("/:id/members", allowRoles("admin"), addTeamMember);
router.delete("/:id/members/:memberId", allowRoles("admin"), removeTeamMember);
router.delete("/:id", allowRoles("admin"), deleteTeam);

module.exports = router;
