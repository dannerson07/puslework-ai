jest.mock("pdf-parse", () => ({
  PDFParse: jest.fn(),
}));

const { PDFParse } = require("pdf-parse");
const extractPdfText = require("../utils/extractPdfText");

describe("extractPdfText", () => {
  const parser = {
    getText: jest.fn(),
    destroy: jest.fn(),
  };

  beforeEach(() => {
    PDFParse.mockImplementation(() => parser);
    parser.getText.mockResolvedValue({ text: "  Extracted PDF text.  " });
    parser.destroy.mockResolvedValue(undefined);
  });

  it("extracts and trims PDF text", async () => {
    await expect(extractPdfText(Buffer.from("pdf data"))).resolves.toBe(
      "Extracted PDF text."
    );
    expect(parser.destroy).toHaveBeenCalled();
  });

  it("rejects empty or invalid input", async () => {
    await expect(extractPdfText(null)).rejects.toThrow(
      "PDF data must be a non-empty buffer."
    );
  });

  it("rejects PDFs with no extractable text and still cleans up", async () => {
    parser.getText.mockResolvedValue({ text: "   " });

    await expect(extractPdfText(Buffer.from("pdf data"))).rejects.toMatchObject({
      code: "PDF_NO_TEXT",
    });
    expect(parser.destroy).toHaveBeenCalled();
  });
});