const { Pinecone } = require("@pinecone-database/pinecone");

let index;

function getPineconeIndex() {
  if (index) return index;

  const apiKey = process.env.PINECONE_API_KEY?.trim();
  const indexName = process.env.PINECONE_INDEX_NAME?.trim();

  if (!apiKey || !indexName) {
    throw new Error("Set PINECONE_API_KEY and PINECONE_INDEX_NAME in backend/.env.");
  }

  const pinecone = new Pinecone({ apiKey });
  index = pinecone.index({ name: indexName });

  return index;
}

module.exports = { getPineconeIndex };