const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    uploaderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    cloudinary: {
      secureUrl: { type: String, required: true },
      publicId: { type: String, required: true },
    },
    pageCount: {
      type: Number,
      min: 0,
    },
    chunkCount: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { timestamps: true }
);

documentSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model("Document", documentSchema);