// Runs once after all test files. Stopping the server here is what lets
// Jest exit cleanly with no open-handle warnings.
module.exports = async () => {
  if (globalThis.__MONGOD__) {
    await globalThis.__MONGOD__.stop();
  }
};
