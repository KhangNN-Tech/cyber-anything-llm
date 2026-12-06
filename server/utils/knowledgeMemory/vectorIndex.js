const { getVectorDbClass } = require("../helpers");

/**
 * Canonical isolated Vector DB namespace for a Workspace's Knowledge Memory.
 * Never shares a namespace with RAG Documents (workspace.slug).
 * @param {number} workspaceId
 * @returns {string}
 */
function knowledgeVectorNamespace(workspaceId) {
  return `km_ws_${workspaceId}`;
}

/**
 * Upsert an active Material into the Workspace's isolated Vector DB namespace.
 * @param {{ publicId: string, workspaceId: number, title: string, content: string, kind: string, status: string|null, createdAt?: Date }} material
 */
async function upsertMaterialVector(material) {
  const vectorDB = getVectorDbClass();
  const namespace = knowledgeVectorNamespace(material.workspaceId);
  const pageContent = `[${material.publicId}] (${material.kind}/${material.status || "UNSET"}) ${material.title}\n${material.content}`;

  // Remove any prior vector for this Material before inserting updated content
  if (typeof vectorDB.deleteDocumentFromNamespace === "function") {
    try {
      await vectorDB.deleteDocumentFromNamespace(namespace, material.publicId);
    } catch {
      // Ignore if not previously indexed
    }
  }

  return vectorDB.addDocumentToNamespace(
    namespace,
    {
      docId: material.publicId,
      id: material.publicId,
      url: `knowledge://${material.workspaceId}/${material.publicId}`,
      title: material.title,
      docAuthor: "knowledge-memory",
      description: `${material.kind}:${material.status || "UNSET"}`,
      docSource: "workspace-knowledge-memory",
      chunkSource: `knowledge://${material.publicId}`,
      published: (material.createdAt || new Date()).toISOString(),
      wordCount: pageContent.split(/\s+/).length,
      pageContent,
      token_count_estimate: Math.ceil(pageContent.length / 4),
    },
    null
  );
}

/**
 * Remove a Material from the Workspace's isolated Vector DB namespace.
 * @param {number} workspaceId
 * @param {string} publicId
 */
async function deleteMaterialVector(workspaceId, publicId) {
  const vectorDB = getVectorDbClass();
  const namespace = knowledgeVectorNamespace(workspaceId);
  if (typeof vectorDB.deleteDocumentFromNamespace === "function") {
    await vectorDB.deleteDocumentFromNamespace(namespace, publicId);
  }
}

module.exports = {
  knowledgeVectorNamespace,
  upsertMaterialVector,
  deleteMaterialVector,
};
