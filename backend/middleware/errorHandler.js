function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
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

  if (error.code === 11000 && error.keyPattern?.email) {
    return res.status(409).json({ error: "That email is already registered." });
  }

  return res.status(500).json({ error: "An unexpected server error occurred." });
}

module.exports = errorHandler;