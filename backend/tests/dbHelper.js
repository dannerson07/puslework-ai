const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;
let tempDbPath;

function findSystemMongod() {
  if (process.env.MONGOMS_SYSTEM_BINARY) return process.env.MONGOMS_SYSTEM_BINARY;
  const mongoRoot = "C:\\Program Files\\MongoDB\\Server";
  if (process.platform === "win32" && fs.existsSync(mongoRoot)) {
    const versions = fs.readdirSync(mongoRoot).sort().reverse();
    for (const version of versions) {
      const candidate = path.join(mongoRoot, version, "bin", "mongod.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

async function connectTestDB() {
  const systemBinary = findSystemMongod();
  const baseTmp = path.join(__dirname, "..", ".tmp-mongo-test");
  fs.mkdirSync(baseTmp, { recursive: true });
  tempDbPath = fs.mkdtempSync(path.join(baseTmp, "run-"));

  mongoServer = await MongoMemoryServer.create({
    instance: {
      dbPath: tempDbPath,
      storageEngine: "wiredTiger",
    },
    ...(systemBinary ? { binary: { systemBinary } } : {}),
  });
  const uri = mongoServer.getUri();
  await mongoose.connect(uri, { dbName: "pulseworksTestDB" });
}

async function clearTestDB() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function closeTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
  if (tempDbPath && fs.existsSync(tempDbPath)) {
    fs.rmSync(tempDbPath, { recursive: true, force: true });
  }
}

module.exports = {
  connectTestDB,
  clearTestDB,
  closeTestDB,
};
