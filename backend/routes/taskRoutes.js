const express = require("express");
const {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  deleteTask,
  addTaskComment,
} = require("../controllers/taskController");

const router = express.Router();
const requireAuth = require("../middleware/requireAuth");
const allowRoles = require("../middleware/allowRoles");
router.use(requireAuth, allowRoles("admin", "manager", "employee"));

router.post("/", allowRoles("admin", "manager"), createTask);
router.get("/", listTasks);
router.get("/:id", getTaskById);
router.put("/:id", updateTask);
router.post("/:id/comments", addTaskComment);
router.delete("/:id", allowRoles("admin", "manager"), deleteTask);

module.exports = router;
