const { summarizeTask } = require("../services/aiService");

async function summarize(req, res) {
  const description = req.body?.description;

  if (typeof description !== "string" || !description.trim()) {
    return res.status(400).json({
      error: "Enter a task description.",
    });
  }

  const text = description.trim();

  if (text.length > 5000) {
    return res.status(400).json({
      error: "Keep the task description within 5,000 characters.",
    });
  }

  try {
    const summary = await summarizeTask(text);
    return res.status(200).json({ summary });
  } catch (error) {
    console.error("Gemini summary failed", error.status ?? error.name);

    if (error.status === 429 || error.status === 503) {
      return res.status(503).json({
        error: "The summary service is busy. Please try again later.",
      });
    }

    return res.status(502).json({
      error: "Couldn’t generate a summary. Please try again later.",
    });
  }
}

module.exports = { summarize };