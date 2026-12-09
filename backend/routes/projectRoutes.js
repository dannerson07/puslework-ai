const express = require("express");
const {
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  deleteProject,
} = require("../controllers/projectController");
const requireAuth = require("../middleware/requireAuth");
const allowRoles = require("../middleware/allowRoles");

const router = express.Router();
router.use(requireAuth);

router.post("/", allowRoles("admin", "manager"), createProject);
router.get("/", listProjects);
router.get("/:id", getProjectById);
router.put("/:id", allowRoles("admin", "manager"), updateProject);
router.delete("/:id", allowRoles("admin", "manager"), deleteProject);

module.exports = router;
