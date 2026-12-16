// Runs before every test file, BEFORE any app code is required.
//
// dotenv never overrides variables that already exist, so the values below
// win even though your real .env (with the Atlas URI) is on disk.
process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.CORS_ORIGIN = 'http://localhost:3000';
process.env.JWT_SECRET = `test-only-secret-${'x'.repeat(40)}`;
process.env.JWT_EXPIRES_IN = '1h';
process.env.DOTENV_CONFIG_QUIET = 'true'; // silence dotenv's startup banner

// Safety: the app's own URI points at a closed local port. Even if some code
// called connectDB() during a test, it could never reach Atlas.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/never-used';
