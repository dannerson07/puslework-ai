const { Pinecone } = require("@pinecone-database/pinecone");

const apiKey = process.env.PINECONE_API_KEY;
const indexName = process.env.PINECONE_INDEX_NAME;

if (!apiKey || !indexName) {
  throw new Error("Set PINECONE_API_KEY and PINECONE_INDEX_NAME in backend/.env.");
}

async function createIndex() {
  const pinecone = new Pinecone({ apiKey });

  const index = await pinecone.indexes.create({
    name: indexName,
    schema: {
      fields: {
        _values: {
          type: "dense_vector",
          dimension: 3072,
          metric: "cosine",
        },
      },
    },
    deployment: {
      deploymentType: "managed",
      cloud: "aws",
      region: "us-east-1",
    },
    waitUntilReady: true,
  });

  console.log(`Pinecone index "${index.name}" is ready.`);
}

createIndex().catch((error) => {
  console.error("Could not create the Pinecone index:", error);
  process.exitCode = 1;
});