jest.mock("../config/aiConfig", () => ({
  ai: {
    models: {
      embedContent: jest.fn(),
    },
  },
}));

const { ai } = require("../config/aiConfig");
const {
  embedDocumentChunks,
  embedQuestion,
} = require("../services/embeddingService");

const vector = () => Array(3072).fill(0.1);

beforeEach(() => {
  ai.models.embedContent.mockImplementation(({ contents }) =>
    Promise.resolve({
      embeddings: contents.map(() => ({ values: vector() })),
    })
  );
});

describe("embeddingService", () => {
  it("embeds document chunks in batches using the retrieval task", async () => {
    const chunks = Array.from({ length: 33 }, (_, index) => `chunk ${index}`);

    const result = await embedDocumentChunks(chunks);

    expect(result).toHaveLength(33);
    expect(ai.models.embedContent).toHaveBeenCalledTimes(2);
    expect(ai.models.embedContent.mock.calls[0][0].config.taskType).toBe(
      "RETRIEVAL_DOCUMENT"
    );
  });

  it("embeds a question using the question-answering task", async () => {
    await expect(embedQuestion("What is in this document?")).resolves.toHaveLength(
      3072
    );

    expect(ai.models.embedContent.mock.calls[0][0].config.taskType).toBe(
      "QUESTION_ANSWERING"
    );
  });

  it("rejects empty input", async () => {
    await expect(embedDocumentChunks([])).rejects.toThrow(
      "Provide one or more non-empty text strings."
    );
  });
});