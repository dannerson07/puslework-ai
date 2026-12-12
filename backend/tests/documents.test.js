const { PassThrough } = require("node:stream");
const request = require("supertest");

jest.mock("../config/cloudinaryConfig", () => ({
  uploader: {
    upload_stream: jest.fn(),
    destroy: jest.fn(),
  },
}));

jest.mock("../services/embeddingService", () => ({
  embedDocumentChunks: jest.fn(),
  embedQuestion: jest.fn(),
}));

jest.mock("../services/documentVectorService", () => ({
  upsertDocumentChunks: jest.fn(),
  deleteDocumentVectors: jest.fn(),
  searchTenantChunks: jest.fn(),
}));

jest.mock("../services/aiService", () => ({
  summarizeTask: jest.fn(),
  answerDocumentQuestion: jest.fn(),
}));

jest.mock("../utils/extractPdfText", () => jest.fn());

const cloudinary = require("../config/cloudinaryConfig");
const { embedDocumentChunks, embedQuestion } = require("../services/embeddingService");
const {
  upsertDocumentChunks,
  deleteDocumentVectors,
  searchTenantChunks,
} = require("../services/documentVectorService");
const { answerDocumentQuestion } = require("../services/aiService");
const extractPdfText = require("../utils/extractPdfText");
const app = require("../app");
const Document = require("../models/Document");
const Team = require("../models/Team");
const User = require("../models/User");
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require("./dbHelper");

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

const password = "test-password-123";
const uploadedAsset = {
  secure_url: "https://res.cloudinary.com/demo/raw/upload/document.pdf",
  public_id: "pulseworks/documents/test-document",
};
const embedding = Array(3072).fill(0.1);

let userNumber = 0;

async function createUser(role = "employee") {
  userNumber += 1;

  return User.create({
    fullName: `Document Test User ${userNumber}`,
    email: `document-user-${userNumber}@example.com`,
    password,
    role,
  });
}

async function signIn(user) {
  const agent = request.agent(app);

  await agent
    .post("/api/auth/login")
    .send({ email: user.email, password })
    .expect(204);

  return agent;
}

async function createTeam(leaderId) {
  userNumber += 1;

  return Team.create({
    name: `Document Test Team ${userNumber}`,
    leaderId,
  });
}

beforeEach(() => {
  extractPdfText.mockResolvedValue("The policy says returns are accepted within 30 days.");
  embedDocumentChunks.mockResolvedValue([embedding]);
  embedQuestion.mockResolvedValue(embedding);
  upsertDocumentChunks.mockResolvedValue(undefined);
  deleteDocumentVectors.mockResolvedValue(undefined);
  searchTenantChunks.mockResolvedValue([]);
  answerDocumentQuestion.mockResolvedValue(
    "The policy accepts returns within 30 days."
  );
  cloudinary.uploader.destroy.mockResolvedValue({ result: "ok" });

  cloudinary.uploader.upload_stream.mockImplementation((_options, callback) => {
    const stream = new PassThrough();
    stream.on("finish", () => callback(null, uploadedAsset));
    return stream;
  });
});

describe("Document API", () => {
  it("answers a question using only the selected team's matching excerpts", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);
    const chunks = [
      {
        documentId: "document-123",
        filename: "returns.pdf",
        chunkIndex: 2,
        text: "Customers may return items within 30 days.",
      },
    ];
    searchTenantChunks.mockResolvedValue(chunks);

    const response = await agent
      .post("/api/files/ask")
      .send({
        teamId: team.id,
        question: "  What is the return period?  ",
      })
      .expect(200);

    expect(embedQuestion).toHaveBeenCalledWith("What is the return period?");
    expect(searchTenantChunks).toHaveBeenCalledWith({
      questionVector: embedding,
      tenantId: team._id,
      topK: 5,
    });
    expect(answerDocumentQuestion).toHaveBeenCalledWith(
      "What is the return period?",
      chunks
    );
    expect(response.body).toEqual({
      answer: "The policy accepts returns within 30 days.",
      sources: [
        {
          documentId: "document-123",
          filename: "returns.pdf",
          chunkIndex: 2,
        },
      ],
    });
  });

  it("returns an empty-source response when no document excerpts match", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);

    const response = await agent
      .post("/api/files/ask")
      .send({ teamId: team.id, question: "What is the return period?" })
      .expect(200);

    expect(response.body).toEqual({
      answer: "No relevant information was found in this team's documents.",
      sources: [],
    });
    expect(answerDocumentQuestion).not.toHaveBeenCalled();
  });

  it("rejects an empty question without calling AI or vector services", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);

    await agent
      .post("/api/files/ask")
      .send({ teamId: team.id, question: "  " })
      .expect(400);

    expect(embedQuestion).not.toHaveBeenCalled();
    expect(searchTenantChunks).not.toHaveBeenCalled();
    expect(answerDocumentQuestion).not.toHaveBeenCalled();
  });

  it("does not search documents for a user outside the selected team", async () => {
    const leader = await createUser("manager");
    const outsider = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(outsider);

    await agent
      .post("/api/files/ask")
      .send({ teamId: team.id, question: "What is the return period?" })
      .expect(403);

    expect(embedQuestion).not.toHaveBeenCalled();
    expect(searchTenantChunks).not.toHaveBeenCalled();
    expect(answerDocumentQuestion).not.toHaveBeenCalled();
  });

it("lists only documents for the selected team and omits Cloudinary details", async () => {
  const leader = await createUser("manager");
  const otherLeader = await createUser("manager");
  const team = await createTeam(leader._id);
  const otherTeam = await createTeam(otherLeader._id);
  const agent = await signIn(leader);

  const documentFields = {
    filename: "guide.pdf",
    uploaderId: leader._id,
    cloudinary: {
      secureUrl: uploadedAsset.secure_url,
      publicId: uploadedAsset.public_id,
    },
    chunkCount: 1,
  };

  await Document.create([
    { ...documentFields, tenantId: team._id },
    { ...documentFields, filename: "other.pdf", tenantId: otherTeam._id },
  ]);

  const response = await agent
    .get(`/api/files?teamId=${team.id}`)
    .expect(200);

  expect(response.body).toHaveLength(1);
  expect(response.body[0].filename).toBe("guide.pdf");
  expect(response.body[0]).not.toHaveProperty("cloudinary");
});

it("deletes only a document belonging to the selected team", async () => {
  const leader = await createUser("manager");
  const team = await createTeam(leader._id);
  const agent = await signIn(leader);

  const document = await Document.create({
    filename: "guide.pdf",
    uploaderId: leader._id,
    tenantId: team._id,
    cloudinary: {
      secureUrl: uploadedAsset.secure_url,
      publicId: uploadedAsset.public_id,
    },
    chunkCount: 1,
  });

  await agent
    .delete(`/api/files/${document.id}?teamId=${team.id}`)
    .expect(204);

  expect(deleteDocumentVectors).toHaveBeenCalledWith(document._id, team._id);
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
    uploadedAsset.public_id,
    expect.objectContaining({ resource_type: "raw" })
  );
  expect(await Document.findById(document._id)).toBeNull();
});

  it("rejects a user who is not in the selected team", async () => {
    const leader = await createUser("manager");
    const outsider = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(outsider);

    await agent
      .post(`/api/files/upload?teamId=${team.id}`)
      .attach("document", Buffer.from("pdf data"), {
        filename: "guide.pdf",
        contentType: "application/pdf",
      })
      .expect(403);

    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    expect(embedDocumentChunks).not.toHaveBeenCalled();
  });

  it("uploads a PDF and saves its metadata without returning the Cloudinary URL", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);

    const response = await agent
      .post(`/api/files/upload?teamId=${team.id}`)
      .attach("document", Buffer.from("mock PDF bytes"), {
        filename: "guide.pdf",
        contentType: "application/pdf",
      })
      .expect(201);

    expect(response.body.filename).toBe("guide.pdf");
    expect(response.body.tenantId.toString()).toBe(team.id);
    expect(response.body).not.toHaveProperty("cloudinary");

    const savedDocument = await Document.findById(response.body._id);
    expect(savedDocument).not.toBeNull();
    expect(savedDocument.uploaderId.equals(leader._id)).toBe(true);
    expect(savedDocument.tenantId.equals(team._id)).toBe(true);
    expect(savedDocument.chunkCount).toBe(1);

    expect(upsertDocumentChunks).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: team._id,
        filename: "guide.pdf",
        chunks: ["The policy says returns are accepted within 30 days."],
      })
    );
  });

  it("rejects non-PDF uploads before processing them", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);

    await agent
      .post(`/api/files/upload?teamId=${team.id}`)
      .attach("document", Buffer.from("not a PDF"), {
        filename: "notes.txt",
        contentType: "text/plain",
      })
      .expect(415);

    expect(extractPdfText).not.toHaveBeenCalled();
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("cleans up Cloudinary and Pinecone if vector indexing fails", async () => {
    const leader = await createUser("manager");
    const team = await createTeam(leader._id);
    const agent = await signIn(leader);

    upsertDocumentChunks.mockRejectedValue(new Error("Pinecone unavailable"));

    await agent
      .post(`/api/files/upload?teamId=${team.id}`)
      .attach("document", Buffer.from("mock PDF bytes"), {
        filename: "guide.pdf",
        contentType: "application/pdf",
      })
      .expect(502);

    expect(deleteDocumentVectors).toHaveBeenCalledWith(
      expect.any(String),
      team._id
    );
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      uploadedAsset.public_id,
      expect.objectContaining({ resource_type: "raw" })
    );
    expect(await Document.countDocuments()).toBe(0);
  });
});