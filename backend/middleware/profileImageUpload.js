const path = require("node:path");
const multer = require("multer");

const allowedTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
    fields: 0,
  },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedType = allowedTypes.get(extension);

    if (!expectedType || file.mimetype !== expectedType) {
      const error = new Error("Choose a JPG, JPEG, PNG, or WebP image.");
      error.code = "INVALID_IMAGE_TYPE";
      return callback(error);
    }

    callback(null, true);
  },
});

module.exports = upload.single("profileImage");