module.exports = {
  testEnvironment: 'node',

  // One in-memory MongoDB for the whole run (started/stopped here, not per file).
  globalSetup: '<rootDir>/tests/globalSetup.js',
  globalTeardown: '<rootDir>/tests/globalTeardown.js',

  // Runs before every test file and BEFORE any app code loads.
  setupFiles: ['<rootDir>/tests/setup/env.js'],

  testMatch: ['<rootDir>/tests/**/*.test.js'],
  testTimeout: 30000,
  clearMocks: true,

  collectCoverageFrom: ['src/**/*.js', '!src/scripts/**', '!src/server.js'],
};
