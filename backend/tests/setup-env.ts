// Runs before any app module. dotenv never overrides a variable that is already set,
// so the real values in .env can't be used by a test.
process.env.MONGO_URI = "mongodb://127.0.0.1:1/tests-never-connect-here";
process.env.ANTHROPIC_API_KEY = "test-key";
process.env.JWT_SECRET = "test-secret";
process.env.ADMIN_REPORT_KEY = "test-admin-key";
process.env.CLIENT_URL = "";
