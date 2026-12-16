const crypto = require('crypto');
const os = require('os');
const mongoose = require('mongoose');
const User = require('../../src/models/User');
const Expense = require('../../src/models/Expense');
const AuditLog = require('../../src/models/AuditLog');

const LOCAL_URI = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/;

/**
 * Connects to the shared in-memory MongoDB, using a database name unique to
 * this test file so files running in parallel can never see each other's data.
 */
const connect = async () => {
  const uri = process.env.TEST_MONGO_URI;

  // Hard guard: tests may only ever talk to a local in-memory server.
  if (!uri || !LOCAL_URI.test(uri)) {
    throw new Error(
      'TEST_MONGO_URI is missing or not a local address. Refusing to connect. ' +
        'Run tests via "npm test" so tests/globalSetup.js can start the in-memory server.'
    );
  }

  const dbName = `test_${crypto.randomBytes(6).toString('hex')}`;
  // Pass `os` explicitly so mongodb v7 doesn't fall back to dynamic `import('os')`,
  // which fails inside Jest's CommonJS VM context.
  await mongoose.connect(uri, { dbName, runtimeAdapters: { os } });

  // Make sure indexes (e.g. unique email, audit log createdAt) exist before any test runs.
  await Promise.all([User.init(), Expense.init(), AuditLog.init()]);
};

const clear = async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
};

const disconnect = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
};

module.exports = { connect, clear, disconnect };
