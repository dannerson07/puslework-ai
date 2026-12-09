const express = require("express");
const {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  promoteEmployee,
  setUserActivation,
  deleteUser,
} = require("../controllers/userController");
const requireAuth = require("../middleware/requireAuth");
const allowRoles = require("../middleware/allowRoles");
const User = require("../models/User");
const profileImageUpload = require("../middleware/profileImageUpload");
const { uploadProfileImage, deleteProfileImage } = require("../controllers/profileImageController");

function requireOwnAccount(req, res, next) {
  if (req.user.role !== "admin" && !req.user._id.equals(req.params.id)) {
    return res.status(403).json({ error: "You can only change your own account." });
  }

  return next();
}

const router = express.Router();
router.post(
  "/me/profile-image",
  requireAuth,
  profileImageUpload,
  uploadProfileImage
);

router.delete("/me/profile-image", requireAuth, deleteProfileImage);

router.get("/", requireAuth, allowRoles("admin"), listUsers);
router.post("/", requireAuth, allowRoles("admin"), createUser);
router.get("/assignees", requireAuth, allowRoles("admin", "manager"), async (req, res, next) => {
  try {
    const filter =
      req.user.role === "admin"
        ? { isActive: { $ne: false } }
        : { isActive: { $ne: false }, $or: [{ role: "employee" }, { _id: req.user._id }] };
    res.json(await User.find(filter).select("fullName email role").sort({ fullName: 1 }));
  } catch (error) {
    next(error);
  }
});
router.get("/:id", requireAuth, requireOwnAccount, getUserById);
router.put("/:id", requireAuth, requireOwnAccount, updateUser);
router.put("/:id/role", requireAuth, allowRoles("admin"), promoteEmployee);
router.put("/:id/activation", requireAuth, allowRoles("admin"), setUserActivation);
router.delete("/:id", requireAuth, requireOwnAccount, deleteUser);

module.exports = router;
