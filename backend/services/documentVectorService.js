const { getPineconeIndex } = require("../config/pineconeConfig");

const UPSERT_BATCH_SIZE = 100;
const EMBEDDING_DIMENSIONS = 3072;

async function upsertDocumentChunks({
  documentId,
  tenantId,
  filename,
  chunks,
  vectors,
}) {
  const id = String(documentId || "").trim();
  const tenant = String(tenantId || "").trim();

  if (!id || !tenant || typeof filename !== "string" || !filename.trim()) {
    throw new TypeError("Document ID, tenant ID, and filename are required.");
  }

  if (
    !Array.isArray(chunks) ||
    chunks.length === 0 ||
    !Array.isArray(vectors) ||
    chunks.length !== vectors.length
  ) {
    throw new RangeError("Provide matching non-empty chunks and vectors.");
  }

  const records = chunks.map((text, chunkIndex) => {
    const values = vectors[chunkIndex];

    if (
      typeof text !== "string" ||
      !text.trim() ||
      !Array.isArray(values) ||
      values.length !== EMBEDDING_DIMENSIONS ||
      !values.every(Number.isFinite)
    ) {
      throw new TypeError(`Invalid text or vector at chunk ${chunkIndex}.`);
    }

    return {
      id: `${id}:${chunkIndex}`,
      values,
      metadata: {
        documentId: id,
        tenantId: tenant,
        filename: filename.trim(),
        chunkIndex,
        text: text.trim(),
      },
    };
  });

  const index = getPineconeIndex();

  for (let offset = 0; offset < records.length; offset += UPSERT_BATCH_SIZE) {
    await index.upsert({
      records: records.slice(offset, offset + UPSERT_BATCH_SIZE),
    });
  }
}

async function deleteDocumentVectors(documentId, tenantId) {
  const id = String(documentId || "").trim();
  const tenant = String(tenantId || "").trim();

  if (!id || !tenant) {
    throw new TypeError("Document ID and tenant ID are required.");
  }

  const index = getPineconeIndex();

  await index.deleteMany({
    filter: {
      $and: [
        { documentId: { $eq: id } },
        { tenantId: { $eq: tenant } },
      ],
    },
  });
}

async function searchTenantChunks({ questionVector, tenantId, topK = 5 }) {
  const tenant = String(tenantId || "").trim();

  if (!tenant) {
    throw new TypeError("Tenant ID is required.");
  }

  if (
    !Array.isArray(questionVector) ||
    questionVector.length !== EMBEDDING_DIMENSIONS ||
    !questionVector.every(Number.isFinite)
  ) {
    throw new TypeError("Provide a valid question embedding vector.");
  }

  if (!Number.isInteger(topK) || topK < 1 || topK > 10) {
    throw new RangeError("topK must be an integer from 1 to 10.");
  }

  const result = await getPineconeIndex().query({
    vector: questionVector,
    topK,
    includeMetadata: true,
    filter: { tenantId: { $eq: tenant } },
  });

  if (!Array.isArray(result.matches)) {
    throw new Error("Pinecone returned an invalid search result.");
  }

  return result.matches.map((match) => {
    const metadata = match.metadata;

    if (
      !metadata ||
      metadata.tenantId !== tenant ||
      typeof metadata.documentId !== "string" ||
      typeof metadata.filename !== "string" ||
      typeof metadata.chunkIndex !== "number" ||
      typeof metadata.text !== "string"
    ) {
      throw new Error("Pinecone returned a match with invalid document metadata.");
    }

    return {
      documentId: metadata.documentId,
      filename: metadata.filename,
      chunkIndex: metadata.chunkIndex,
      text: metadata.text,
    };
  });
}

module.exports = {
  upsertDocumentChunks,
  deleteDocumentVectors,
  searchTenantChunks,
};