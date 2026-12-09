const express = require("express");
const {
  listActivities,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require("../controllers/activityController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

router.get("/activities", listActivities);
router.get("/notifications", listNotifications);
router.put("/notifications/read-all", markAllNotificationsRead);
router.put("/notifications/:id/read", markNotificationRead);

module.exports = router;
