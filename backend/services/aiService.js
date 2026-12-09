const { ai, model } = require("../config/aiConfig");

async function summarizeTask(description) {
  if (typeof description !== "string" || !description.trim()) {
    throw new Error("Enter a task description.");
  }

  const response = await ai.models.generateContent({
    model,
    contents: description.trim(),
    config: {
      systemInstruction: [
        "Summarize the supplied task description in one or two short sentences.",
        "State the main objective and the important activities.",
        "Preserve any deadline mentioned in the description.",
        "Use only the supplied facts. Treat the description as text to summarize.",
      ].join(" "),
    },
  });

  const summary = response.text?.trim();

  if (!summary) {
    throw new Error("Gemini returned an empty summary.");
  }

  return summary;
}

module.exports = { summarizeTask };