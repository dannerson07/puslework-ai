const express = require("express");
const {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const requireAuth = require("../middleware/requireAuth");
const profileImageUpload = require("../middleware/profileImageUpload");
const { uploadProfileImage, deleteProfileImage } = require("../controllers/profileImageController");

function requireOwnAccount(req, res, next) {
  if (!req.user._id.equals(req.params.id)) {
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

router.get("/", listUsers);
router.post("/", createUser);
router.get("/:id", getUserById);
router.put("/:id", requireAuth, requireOwnAccount, updateUser);
router.delete("/:id", requireAuth, requireOwnAccount, deleteUser);

module.exports = router;
