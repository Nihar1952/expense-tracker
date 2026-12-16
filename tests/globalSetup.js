const { MongoMemoryServer } = require('mongodb-memory-server');

// Runs once before all test files. The first ever run downloads a MongoDB
// binary (~100MB+); Jest applies no timeout to globalSetup, so that's fine.
module.exports = async () => {
  const mongod = await MongoMemoryServer.create();

  // Kept on globalThis so globalTeardown (same process) can stop it.
  globalThis.__MONGOD__ = mongod;

  // Inherited by Jest's worker processes. Deliberately NOT named MONGODB_URI,
  // so there is no way to confuse it with the real connection string.
  process.env.TEST_MONGO_URI = mongod.getUri();
};
