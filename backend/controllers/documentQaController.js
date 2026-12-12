const { embedQuestion } = require("../services/embeddingService");
const { searchTenantChunks } = require("../services/documentVectorService");
const { answerDocumentQuestion } = require("../services/aiService");

async function askDocumentQuestion(req, res) {
  const question = req.body?.question;

  if (typeof question !== "string" || !question.trim()) {
    return res.status(400).json({ error: "Enter a question." });
  }

  const trimmedQuestion = question.trim();

  if (trimmedQuestion.length > 1000) {
    return res.status(400).json({
      error: "Keep the question within 1,000 characters.",
    });
  }

  try {
    const questionVector = await embedQuestion(trimmedQuestion);
    const chunks = await searchTenantChunks({
      questionVector,
      tenantId: req.documentTenantId,
      topK: 5,
    });

    if (chunks.length === 0) {
      return res.status(200).json({
        answer: "No relevant information was found in this team's documents.",
        sources: [],
      });
    }

    const answer = await answerDocumentQuestion(trimmedQuestion, chunks);
    const sources = chunks.map(({ documentId, filename, chunkIndex }) => ({
      documentId,
      filename,
      chunkIndex,
    }));

    return res.status(200).json({ answer, sources });
  } catch (error) {
    console.error("Document question answering failed:", error.status ?? error.name);

    if (error.status === 429 || error.status === 503) {
      return res.status(503).json({
        error: "The document question service is busy. Please try again later.",
      });
    }

    return res.status(502).json({
      error: "Could not answer the document question. Please try again later.",
    });
  }
}

module.exports = { askDocumentQuestion };