const multer = require("multer");

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof multer.MulterError) {
    const isDocumentUpload = req.path.startsWith("/api/files");

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error: isDocumentUpload
          ? "PDF documents must be 10 MB or smaller."
          : "Profile images must be 2 MB or smaller.",
      });
    }

    return res.status(400).json({
      error: isDocumentUpload
        ? "Send one PDF using the document field."
        : "Send one file using the profileImage field.",
    });
  }

  if (error.code === "INVALID_PDF_TYPE" || error.code === "INVALID_IMAGE_TYPE") {
    return res.status(415).json({ error: error.message });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }

  if (error.name === "ValidationError") {
    const fields = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [
        field,
        issue.message,
      ])
    );

    return res.status(400).json({ error: "Validation failed.", fields });
  }

  if (error.name === "CastError") {
    return res.status(400).json({ error: "Invalid resource ID." });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      error: "This record was updated elsewhere. Refresh and try again.",
    });
  }

  if (error.code === 11000 && error.keyPattern?.email) {
    return res.status(409).json({ error: "That email is already registered." });
  }

  return res.status(500).json({ error: "An unexpected server error occurred." });
}

module.exports = errorHandler;