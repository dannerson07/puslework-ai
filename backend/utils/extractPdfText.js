const { PDFParse } = require("pdf-parse");

async function extractPdfText(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new TypeError("PDF data must be a non-empty buffer.");
  }

  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    const text = result.text.trim();

    if (!text) {
      const error = new Error("This PDF contains no extractable text.");
      error.code = "PDF_NO_TEXT";
      throw error;
    }

    return text;
  } finally {
    await parser.destroy();
  }
}

module.exports = extractPdfText;