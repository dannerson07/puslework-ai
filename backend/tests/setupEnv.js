process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "pulseworks-test-jwt-secret-key-at-least-32-chars";
process.env.JWT_TTL_SECONDS = "3600";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || "test-gemini-api-key";
