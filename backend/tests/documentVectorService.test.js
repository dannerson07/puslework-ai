jest.mock("../config/pineconeConfig", () => ({
  getPineconeIndex: jest.fn(),
}));

const { getPineconeIndex } = require("../config/pineconeConfig");
const {
  upsertDocumentChunks,
  deleteDocumentVectors,
  searchTenantChunks,
} = require("../services/documentVectorService");

const vector = () => Array(3072).fill(0.1);

describe("documentVectorService", () => {
  const index = {
    upsert: jest.fn(),
    deleteMany: jest.fn(),
    query: jest.fn(),
  };

  beforeEach(() => {
    getPineconeIndex.mockReturnValue(index);
    index.upsert.mockResolvedValue(undefined);
    index.deleteMany.mockResolvedValue(undefined);
    index.query.mockResolvedValue({ matches: [] });
  });

  it("stores chunks with document and tenant metadata", async () => {
    await upsertDocumentChunks({
      documentId: "doc-1",
      tenantId: "team-1",
      filename: "guide.pdf",
      chunks: ["First chunk"],
      vectors: [vector()],
    });

    const [{ records }] = index.upsert.mock.calls[0];

    expect(records[0]).toMatchObject({
      id: "doc-1:0",
      metadata: {
        documentId: "doc-1",
        tenantId: "team-1",
        filename: "guide.pdf",
        chunkIndex: 0,
        text: "First chunk",
      },
    });
    expect(records[0].values).toHaveLength(3072);
  });

  it("splits large upserts into batches of 100", async () => {
    const chunks = Array.from({ length: 101 }, (_, index) => `Chunk ${index}`);
    const vectors = chunks.map(() => vector());

    await upsertDocumentChunks({
      documentId: "doc-1",
      tenantId: "team-1",
      filename: "guide.pdf",
      chunks,
      vectors,
    });

    expect(index.upsert).toHaveBeenCalledTimes(2);
    expect(index.upsert.mock.calls[0][0].records).toHaveLength(100);
    expect(index.upsert.mock.calls[1][0].records).toHaveLength(1);
  });

  it("deletes only vectors matching both document and tenant", async () => {
    await deleteDocumentVectors("doc-1", "team-1");

    expect(index.deleteMany).toHaveBeenCalledWith({
      filter: {
        $and: [
          { documentId: { $eq: "doc-1" } },
          { tenantId: { $eq: "team-1" } },
        ],
      },
    });
  });

  it("searches only the requested tenant and returns matching chunks", async () => {
    const questionVector = vector();

    index.query.mockResolvedValue({
      matches: [
        {
          metadata: {
            tenantId: "team-1",
            documentId: "doc-1",
            filename: "guide.pdf",
            chunkIndex: 0,
            text: "Relevant text",
          },
        },
      ],
    });

    const matches = await searchTenantChunks({
      questionVector,
      tenantId: "team-1",
    });

    expect(index.query).toHaveBeenCalledWith({
      vector: questionVector,
      topK: 5,
      includeMetadata: true,
      filter: { tenantId: { $eq: "team-1" } },
    });
    expect(matches[0].text).toBe("Relevant text");
  });

  it("rejects a result whose tenant metadata does not match", async () => {
    index.query.mockResolvedValue({
      matches: [
        {
          metadata: {
            tenantId: "another-team",
            documentId: "doc-1",
            filename: "guide.pdf",
            chunkIndex: 0,
            text: "Should not be returned",
          },
        },
      ],
    });

    await expect(
      searchTenantChunks({
        questionVector: vector(),
        tenantId: "team-1",
      })
    ).rejects.toThrow("Pinecone returned a match with invalid document metadata.");
  });
});