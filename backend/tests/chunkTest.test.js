const chunkText = require("../utils/chunkText");

describe("chunkText", () => {
  it("normalizes whitespace and returns no chunks for blank text", () => {
    expect(chunkText(" \n\t ")).toEqual([]);
    expect(chunkText("  alpha \n beta  ")).toEqual(["alpha beta"]);
  });

  it("keeps chunks within the limit and overlaps at word boundaries", () => {
    const chunks = chunkText("alpha beta gamma delta", {
      maxChars: 12,
      overlap: 4,
    });

    expect(chunks).toEqual(["alpha beta", "beta gamma", "delta"]);
    expect(chunks.every((chunk) => chunk.length <= 12)).toBe(true);
  });

  it("rejects invalid chunk settings", () => {
    expect(() => chunkText("text", { maxChars: 0 })).toThrow(RangeError);
    expect(() => chunkText("text", { maxChars: 10, overlap: 10 })).toThrow(
      RangeError
    );
  });
});