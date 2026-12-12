const { ai } = require("../config/aiConfig");

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 3072;
const BATCH_SIZE = 32;

async function embedTexts(texts, taskType) {
  if (
    !Array.isArray(texts) ||
    texts.length === 0 ||
    !texts.every((text) => typeof text === "string" && text.trim())
  ) {
    throw new TypeError("Provide one or more non-empty text strings.");
  }

  const vectors = [];

  for (let offset = 0; offset < texts.length; offset += BATCH_SIZE) {
    const batch = texts.slice(offset, offset + BATCH_SIZE);

    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: batch.map((text) => text.trim()),
      config: {
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });

    if (!Array.isArray(response.embeddings) || response.embeddings.length !== batch.length) {
      throw new Error("Gemini returned an unexpected number of embeddings.");
    }

    for (const embedding of response.embeddings) {
      const values = embedding.values;

      if (
        !Array.isArray(values) ||
        values.length !== EMBEDDING_DIMENSIONS ||
        !values.every(Number.isFinite)
      ) {
        throw new Error("Gemini returned an invalid embedding vector.");
      }

      vectors.push(values);
    }
  }

  return vectors;
}

function embedDocumentChunks(chunks) {
  return embedTexts(chunks, "RETRIEVAL_DOCUMENT");
}

async function embedQuestion(question) {
  const [vector] = await embedTexts([question], "QUESTION_ANSWERING");
  return vector;
}

module.exports = { embedDocumentChunks, embedQuestion };