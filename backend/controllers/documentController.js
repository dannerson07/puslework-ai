const mongoose = require("mongoose");
const cloudinary = require("../config/cloudinaryConfig");
const Document = require("../models/Document");
const { embedDocumentChunks } = require("../services/embeddingService");
const {
  upsertDocumentChunks,
  deleteDocumentVectors,
} = require("../services/documentVectorService");
const chunkText = require("../utils/chunkText");
const extractPdfText = require("../utils/extractPdfText");

function uploadPdf(buffer, documentId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "pulseworks/documents",
        public_id: documentId,
        resource_type: "raw",
      },
      (error, result) => {
        if (error) return reject(error);

        if (!result?.secure_url || !result?.public_id) {
          return reject(new Error("Cloudinary returned incomplete upload details."));
        }

        resolve(result);
      }
    );

    stream.on("error", reject);
    stream.end(buffer);
  });
}

async function cleanUpUpload(documentId, tenantId, vectorsAttempted, asset) {
  if (vectorsAttempted) {
    try {
      await deleteDocumentVectors(documentId, tenantId);
    } catch (error) {
      console.error("Document vector cleanup failed:", error.status ?? error.name);
    }
  }

  if (asset?.public_id) {
    try {
      const result = await cloudinary.uploader.destroy(asset.public_id, {
        resource_type: "raw",
        invalidate: true,
      });

      if (result.result !== "ok" && result.result !== "not found") {
        throw new Error("Cloudinary did not confirm document cleanup.");
      }
    } catch (error) {
      console.error("Cloudinary document cleanup failed:", error.name);
    }
  }
}

async function uploadDocument(req, res, next) {
  if (!req.file?.buffer?.length) {
    return res.status(400).json({ error: "Choose a PDF document to upload." });
  }

  const tenantId = req.documentTenantId;
  const documentId = new mongoose.Types.ObjectId();
  const filename = req.file.originalname
    .replace(/[\\/]/g, "_")
    .trim()
    .slice(0, 255);

  let stage = "PDF parsing";
  let asset;
  let vectorsAttempted = false;

  try {
    const text = await extractPdfText(req.file.buffer);
    const chunks = chunkText(text);

    if (chunks.length === 0) {
      return res.status(422).json({
        error: "This PDF does not contain searchable text.",
      });
    }

    stage = "Gemini embedding";
    const vectors = await embedDocumentChunks(chunks);

    stage = "Cloudinary upload";
    asset = await uploadPdf(req.file.buffer, documentId.toString());

    stage = "Pinecone indexing";
    vectorsAttempted = true;
    await upsertDocumentChunks({
      documentId,
      tenantId,
      filename,
      chunks,
      vectors,
    });

    stage = "MongoDB save";
    const document = await Document.create({
      _id: documentId,
      filename,
      uploaderId: req.user._id,
      tenantId,
      cloudinary: {
        secureUrl: asset.secure_url,
        publicId: asset.public_id,
      },
      chunkCount: chunks.length,
    });

    return res.status(201).json({
      _id: document._id,
      filename: document.filename,
      uploaderId: document.uploaderId,
      tenantId: document.tenantId,
      chunkCount: document.chunkCount,
      createdAt: document.createdAt,
    });
  } catch (error) {
    await cleanUpUpload(documentId.toString(), tenantId, vectorsAttempted, asset);

    if (stage === "PDF parsing") {
      if (error.code === "PDF_NO_TEXT") {
        return res.status(422).json({ error: error.message });
      }

      console.error("PDF document parsing failed:", error.name);
      return res.status(415).json({
        error: "Could not read this PDF. Check that it is a valid, unencrypted PDF.",
      });
    }

    console.error(`Document ${stage.toLowerCase()} failed:`, error.status ?? error.name);

    if (error.status === 429 || error.status === 503) {
      return res.status(503).json({
        error: "A document processing service is busy. Please try again later.",
      });
    }

    if (stage === "Gemini embedding" || stage === "Cloudinary upload" || stage === "Pinecone indexing") {
      return res.status(502).json({
        error: "A document processing service could not complete the upload.",
      });
    }

    return next(error);
  }
}

async function listDocuments(req, res, next) {
  try {
    const documents = await Document.find({
      tenantId: req.documentTenantId,
    })
      .select("_id filename uploaderId tenantId chunkCount createdAt")
      .sort({ createdAt: -1 });

    return res.json(documents);
  } catch (error) {
    return next(error);
  }
}

async function deleteDocument(req, res, next) {
  const { id } = req.params;

  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "Invalid document ID." });
  }

  let stage = "Pinecone vector deletion";

  try {
    const document = await Document.findOne({
      _id: id,
      tenantId: req.documentTenantId,
    });

    if (!document) {
      return res.status(404).json({ error: "Document not found." });
    }

    await deleteDocumentVectors(document._id, document.tenantId);

    stage = "Cloudinary file deletion";
    const result = await cloudinary.uploader.destroy(
      document.cloudinary.publicId,
      { resource_type: "raw", invalidate: true }
    );

    if (result.result !== "ok" && result.result !== "not found") {
      console.error("Cloudinary document deletion was not confirmed.");
      return res.status(502).json({
        error: "Could not fully delete the document. Please retry.",
      });
    }

    stage = "MongoDB document deletion";
    await document.deleteOne();

    return res.status(204).end();
  } catch (error) {
    console.error(`Document ${stage.toLowerCase()} failed:`, error.status ?? error.name);

    if (stage !== "MongoDB document deletion") {
      return res.status(502).json({
        error: "Could not fully delete the document. Please retry.",
      });
    }

    return next(error);
  }
}

module.exports = {
  uploadDocument,
  listDocuments,
  deleteDocument,
};