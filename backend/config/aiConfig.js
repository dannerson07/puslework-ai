const { GoogleGenAI } = require("@google/genai");

const apiKey = process.env.GEMINI_API_KEY?.trim();

if (!apiKey) {
  throw new Error("Set GEMINI_API_KEY in backend/.env.");
}

const ai = new GoogleGenAI({ apiKey });
const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";

module.exports = { ai, model };