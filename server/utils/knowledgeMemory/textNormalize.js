const crypto = require("crypto");

/**
 * Fold Vietnamese diacritics and lowercase text for accent-insensitive FTS5 matching.
 * @param {string} text
 * @returns {string}
 */
function normalizeVietnamese(text = "") {
  return String(text)
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compute a deterministic SHA-256 hex digest of trimmed content.
 * @param {string} content
 * @returns {string}
 */
function sha256Content(content = "") {
  return crypto
    .createHash("sha256")
    .update(String(content).trim(), "utf8")
    .digest("hex");
}

/**
 * Generate a stable canonical Material public identifier (MAT-XXXXXXXX).
 * @returns {string}
 */
function generateMaterialPublicId() {
  const hex = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `MAT-${hex}`;
}

module.exports = {
  normalizeVietnamese,
  sha256Content,
  generateMaterialPublicId,
};
