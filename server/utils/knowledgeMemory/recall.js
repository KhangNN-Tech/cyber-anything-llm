const prisma = require("../prisma");
const { getVectorDbClass } = require("../helpers");
const { normalizeVietnamese } = require("./textNormalize");
const { searchMaterialsFts } = require("./ftsIndex");
const { knowledgeVectorNamespace } = require("./vectorIndex");
const { computeEffectiveSalience, reinforceSalience } = require("./salience");

const STATUS_WEIGHT = {
  CONFIRMED: 1.4,
  PROPOSED: 1.0,
  IDEA: 0.8,
};

const ASSOCIATIVE_TYPES = [
  "EXTENDS",
  "DEPENDS_ON",
  "SOLVES",
  "SUPPORTS",
  "CONTRADICTS",
];

const HISTORICAL_PATTERNS = [
  /\b(truoc day|tung dung|lich su|tai sao bo|thay doi|bac bo|cu hon|phien ban cu)\b/i,
  /\b(previously|used to|history|historical|why rejected|superseded|evolved|evolution|abandoned|old version)\b/i,
];

function isHistoricalQuery(query = "") {
  const normalized = normalizeVietnamese(query);
  return HISTORICAL_PATTERNS.some((re) => re.test(normalized));
}

/**
 * Retrieve active Materials (with 1-hop Associative Recall), optional Historical Recall,
 * and open conflict alerts for a Workspace query.
 */
async function recallWorkspaceKnowledge({
  workspace,
  prompt = "",
  topK = 6,
}) {
  if (!workspace?.id || workspace.knowledgeMemoryEnabled === false) {
    return { active: [], associative: [], historical: [], conflicts: [] };
  }

  const query = String(prompt || "").trim();
  if (!query) {
    return { active: [], associative: [], historical: [], conflicts: [] };
  }

  const rrfScores = new Map();
  const K = 60;

  // 1. Lexical FTS5 candidates (Vietnamese-folded)
  try {
    const ftsIds = await searchMaterialsFts(workspace.id, query, 15);
    ftsIds.forEach((pubId, idx) => {
      rrfScores.set(pubId, (rrfScores.get(pubId) || 0) + 1 / (K + idx + 1));
    });
  } catch {
    // Non-fatal
  }

  // 2. Isolated Vector DB candidates (km_ws_<workspaceId>)
  try {
    const vectorDB = getVectorDbClass();
    if (typeof vectorDB.performSimilaritySearch === "function") {
      const { sources = [] } = await vectorDB.performSimilaritySearch({
        namespace: knowledgeVectorNamespace(workspace.id),
        input: query,
        similarityThreshold: 0.25,
        topN: 10,
        rerank: false,
      });
      sources.forEach((src, idx) => {
        if (src?.id && /^MAT-[A-F0-9]{8}$/i.test(src.id)) {
          rrfScores.set(
            src.id,
            (rrfScores.get(src.id) || 0) + 1 / (K + idx + 1)
          );
        }
      });
    }
  } catch {
    // Non-fatal
  }

  const candidatePublicIds = Array.from(rrfScores.keys());
  const allCandidates =
    candidatePublicIds.length > 0
      ? await prisma.knowledge_materials.findMany({
          where: {
            workspaceId: workspace.id,
            archivedAt: null,
            publicId: { in: candidatePublicIds },
          },
        })
      : [];

  const now = new Date();
  const activePool = allCandidates
    .filter((m) => m.status !== "SUPERSEDED" && m.status !== "REJECTED")
    .map((m) => {
      const rrf = rrfScores.get(m.publicId) || 0.01;
      const effSalience = computeEffectiveSalience(m, now);
      const statusWeight = STATUS_WEIGHT[m.status] || 0.9;
      return { material: m, score: rrf * effSalience * statusWeight };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.material);

  const activeIds = new Set(activePool.map((m) => m.id));

  // 3. 1-hop Associative Recall across Relationships
  const associative = [];
  const conflicts = [];

  if (activeIds.size > 0) {
    const idList = Array.from(activeIds);
    const rels = await prisma.knowledge_relationships.findMany({
      where: {
        workspaceId: workspace.id,
        type: { in: ASSOCIATIVE_TYPES },
        OR: [
          { fromMaterialId: { in: idList } },
          { toMaterialId: { in: idList } },
        ],
      },
      include: {
        fromMaterial: true,
        toMaterial: true,
      },
      take: 20,
    });

    const seenAssoc = new Set(idList);
    for (const rel of rels) {
      if (rel.type === "CONTRADICTS") {
        conflicts.push(
          `Open contradiction between ${rel.fromMaterial?.publicId} and ${rel.toMaterial?.publicId}${rel.note ? ` (${rel.note})` : ""}.`
        );
      }

      const neighbor = activeIds.has(rel.fromMaterialId)
        ? rel.toMaterial
        : rel.fromMaterial;
      if (
        neighbor &&
        !neighbor.archivedAt &&
        neighbor.status !== "SUPERSEDED" &&
        neighbor.status !== "REJECTED" &&
        !seenAssoc.has(neighbor.id)
      ) {
        seenAssoc.add(neighbor.id);
        associative.push({
          material: neighbor,
          relationType: rel.type,
          origin: rel.origin,
        });
      }
    }

    // Check open Review Queue Pending Actions touching retrieved Materials
    const openPending = await prisma.knowledge_pending_actions.findMany({
      where: {
        workspaceId: workspace.id,
        status: "pending",
        targetMaterialId: { in: idList },
      },
      include: { targetMaterial: true },
      take: 5,
    });
    for (const pa of openPending) {
      conflicts.push(
        `Pending Review Queue item (#${pa.id}, ${pa.actionType}) affects ${pa.targetMaterial?.publicId || "a Material"}${pa.reasoning ? `: ${pa.reasoning}` : ""}.`
      );
    }
  }

  // 4. Historical Recall when user asks about past decisions / changes / rejected ideas
  const historical = [];
  if (isHistoricalQuery(query)) {
    const seenHist = new Set();

    // Walk SUPERSEDES edges from active hits
    if (activeIds.size > 0) {
      const supRels = await prisma.knowledge_relationships.findMany({
        where: {
          workspaceId: workspace.id,
          type: "SUPERSEDES",
          fromMaterialId: { in: Array.from(activeIds) },
        },
        include: { toMaterial: true, fromMaterial: true },
        take: 10,
      });
      for (const rel of supRels) {
        if (rel.toMaterial && !seenHist.has(rel.toMaterial.id)) {
          seenHist.add(rel.toMaterial.id);
          historical.push({
            material: rel.toMaterial,
            lineageNote: `Superseded by ${rel.fromMaterial?.publicId}`,
          });
        }
      }
    }

    // Also include any SUPERSEDED/REJECTED hits from FTS5 candidates
    for (const m of allCandidates) {
      if (
        (m.status === "SUPERSEDED" || m.status === "REJECTED") &&
        !seenHist.has(m.id)
      ) {
        seenHist.add(m.id);
        historical.push({
          material: m,
          lineageNote: `Historical (${m.status})`,
        });
      }
    }
  }

  // 5. Fire-and-forget Salience reinforcement for active recalled Materials
  if (activePool.length > 0) {
    Promise.all(
      activePool.map((m) =>
        prisma.knowledge_materials.update({
          where: { id: m.id },
          data: {
            salience: reinforceSalience(m.salience, 0.1),
            lastUsedAt: now,
          },
        })
      )
    ).catch(() => {});
  }

  return { active: activePool, associative, historical, conflicts };
}

/**
 * Append a grounded Workspace Knowledge Memory section to systemPrompt.
 */
async function promptWithKnowledgeMemory({
  systemPrompt = "",
  workspace = null,
  prompt = "",
}) {
  if (!workspace?.id || workspace.knowledgeMemoryEnabled === false) {
    return systemPrompt;
  }

  const { active, associative, historical, conflicts } =
    await recallWorkspaceKnowledge({ workspace, prompt });

  if (
    active.length === 0 &&
    associative.length === 0 &&
    historical.length === 0 &&
    conflicts.length === 0
  ) {
    return systemPrompt;
  }

  const lines = [
    "",
    "## Workspace Knowledge Memory (Memory Grounding Rules)",
    "- Cite exact Material IDs (e.g. `[MAT-XXXXXXXX]`) for all `STORED` facts. Never fabricate Material IDs.",
    "- Clearly distinguish `STORED` knowledge (verified in memory), `INFERRED` connections (synthesized across Materials), and `PROPOSED` ideas.",
    "- If a `CONFIRMED` Material conflicts with an older uploaded RAG document chunk, prioritize the `CONFIRMED` Material and explicitly note the discrepancy.",
    "- Never present `SUPERSEDED` or `REJECTED` historical Materials as currently active truth.",
  ];

  if (active.length > 0) {
    lines.push("", "### Active Materials");
    for (const m of active) {
      lines.push(
        `- [${m.publicId}] (${m.kind} | ${m.status || "UNSET"}) **${m.title}**: ${m.content}`
      );
    }
  }

  if (associative.length > 0) {
    lines.push("", "### Associated Materials (1-Hop Context)");
    for (const { material: m, relationType, origin } of associative) {
      lines.push(
        `- [${m.publicId}] (${relationType}, ${origin} | ${m.status || "UNSET"}) **${m.title}**: ${m.content}`
      );
    }
  }

  if (historical.length > 0) {
    lines.push("", "### Historical Materials (Not Currently Active)");
    for (const { material: m, lineageNote } of historical) {
      lines.push(
        `- [${m.publicId}] (${m.status} — ${lineageNote}) **${m.title}**: ${m.content}`
      );
    }
  }

  if (conflicts.length > 0) {
    lines.push(
      "",
      "### Open Conflicts / Review Queue Warnings (Proactively alert the user)"
    );
    for (const c of conflicts) {
      lines.push(`- ${c}`);
    }
  }

  return `${systemPrompt}\n${lines.join("\n")}`;
}

module.exports = {
  isHistoricalQuery,
  recallWorkspaceKnowledge,
  promptWithKnowledgeMemory,
};
