function chunkText(text, { maxChars = 1200, overlap = 200 } = {}) {
  if (typeof text !== "string") {
    throw new TypeError("Text must be a string.");
  }

  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new RangeError("maxChars must be a positive integer.");
  }

  if (!Number.isInteger(overlap) || overlap < 0 || overlap >= maxChars) {
    throw new RangeError("overlap must be a non-negative integer smaller than maxChars.");
  }

  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const words = normalized.split(" ");
  const chunks = [];
  let start = 0;

  while (start < words.length) {
    let end = start;
    let length = 0;

    while (end < words.length) {
      const nextLength = words[end].length + (end > start ? 1 : 0);

      if (end > start && length + nextLength > maxChars) break;

      length += nextLength;
      end += 1;
    }

    chunks.push(words.slice(start, end).join(" "));
    if (end === words.length) break;

    let nextStart = end;
    let overlapLength = 0;

    while (nextStart > start + 1) {
      const candidateLength =
        words[nextStart - 1].length + (overlapLength > 0 ? 1 : 0);

      if (overlapLength + candidateLength > overlap) break;

      overlapLength += candidateLength;
      nextStart -= 1;
    }

    start = nextStart;
  }

  return chunks;
}

module.exports = chunkText;