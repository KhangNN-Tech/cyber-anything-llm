const prisma = require("../prisma");
const { normalizeVietnamese } = require("./textNormalize");

let ftsInitialized = false;

/**
 * Ensure the SQLite FTS5 virtual table exists.
 * Safe to call repeatedly; idempotent via IF NOT EXISTS.
 */
async function ensureFtsTable() {
  if (ftsInitialized) return;
  await prisma.$executeRawUnsafe(`
    CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_materials_fts USING fts5(
      public_id UNINDEXED,
      workspace_id UNINDEXED,
      title,
      content,
      normalized_text
    );
  `);
  ftsInitialized = true;
}

/**
 * Upsert a Material into the FTS5 index.
 * @param {{ publicId: string, workspaceId: number, title: string, content: string, normalizedContent?: string }} material
 */
async function upsertMaterialFts(material) {
  await ensureFtsTable();
  const normalized =
    material.normalizedContent ||
    normalizeVietnamese(`${material.title} ${material.content}`);

  await prisma.$executeRawUnsafe(
    `DELETE FROM knowledge_materials_fts WHERE public_id = ?`,
    material.publicId
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO knowledge_materials_fts (public_id, workspace_id, title, content, normalized_text) VALUES (?, ?, ?, ?, ?)`,
    material.publicId,
    String(material.workspaceId),
    material.title,
    material.content,
    normalized
  );
}

/**
 * Remove a Material from the FTS5 index.
 * @param {string} publicId
 */
async function deleteMaterialFts(publicId) {
  await ensureFtsTable();
  await prisma.$executeRawUnsafe(
    `DELETE FROM knowledge_materials_fts WHERE public_id = ?`,
    publicId
  );
}

/**
 * Search active Materials in a Workspace using FTS5 with Vietnamese folding.
 * Returns matching publicIds ordered by BM25 relevance.
 * @param {number} workspaceId
 * @param {string} query
 * @param {number} [limit=20]
 * @returns {Promise<string[]>}
 */
async function searchMaterialsFts(workspaceId, query, limit = 20) {
  await ensureFtsTable();
  const tokens = normalizeVietnamese(query)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return [];

  const ftsQuery = tokens.map((t) => `"${t}"*`).join(" OR ");
  const rows = await prisma.$queryRawUnsafe(
    `SELECT public_id FROM knowledge_materials_fts WHERE workspace_id = ? AND knowledge_materials_fts MATCH ? ORDER BY bm25(knowledge_materials_fts) LIMIT ?`,
    String(workspaceId),
    ftsQuery,
    limit
  );
  return rows.map((r) => r.public_id);
}

module.exports = {
  ensureFtsTable,
  upsertMaterialFts,
  deleteMaterialFts,
  searchMaterialsFts,
};
