const path = require("node:path");
const multer = require("multer");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 0,
  },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();

    if (extension !== ".pdf" || file.mimetype !== "application/pdf") {
      const error = new Error("Choose a PDF document.");
      error.code = "INVALID_PDF_TYPE";
      return callback(error);
    }

    callback(null, true);
  },
});

module.exports = upload.single("document");