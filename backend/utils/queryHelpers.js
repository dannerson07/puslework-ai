function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseIsoDate(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function parsePagination(page = "1", limit = "10") {
  const pageNumber = Number(page);
  const pageSize = Number(limit);
  const offset = (pageNumber - 1) * pageSize;
  if (
    !/^[1-9]\d*$/.test(page) ||
    !/^[1-9]\d*$/.test(limit) ||
    !Number.isSafeInteger(pageNumber) ||
    !Number.isSafeInteger(offset) ||
    pageSize > 100
  ) {
    return null;
  }
  return { pageNumber, pageSize, offset };
}

module.exports = {
  isPlainObject,
  escapeRegex,
  isValidIsoDate,
  parseIsoDate,
  parsePagination,
};
