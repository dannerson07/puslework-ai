const express = require("express");
const requireAuth = require("../middleware/requireAuth");
const requireTeamAccess = require("../middleware/requireTeamAccess");
const aiRateLimiter = require("../middleware/aiRateLimiter");
const documentUpload = require("../middleware/documentUpload");
const {
  uploadDocument,
  listDocuments,
  deleteDocument,
} = require("../controllers/documentController");
const { askDocumentQuestion } = require("../controllers/documentQaController");

const router = express.Router();

router.post(
  "/upload",
  requireAuth,
  requireTeamAccess("query"),
  aiRateLimiter,
  documentUpload,
  uploadDocument
);

router.post(
  "/ask",
  requireAuth,
  requireTeamAccess("body"),
  aiRateLimiter,
  askDocumentQuestion
);

router.get(
  "/",
  requireAuth,
  requireTeamAccess("query"),
  listDocuments
);

router.delete(
  "/:id",
  requireAuth,
  requireTeamAccess("query"),
  deleteDocument
);

module.exports = router;