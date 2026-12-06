const PQueue = require("p-queue").default || require("p-queue");
const extractJson = require("extract-json-from-string");
const { jsonrepair } = require("jsonrepair");
const prisma = require("../prisma");
const { resolveProviderConnector, getVectorDbClass } = require("../helpers");
const {
  normalizeVietnamese,
  sha256Content,
  generateMaterialPublicId,
} = require("./textNormalize");
const { upsertMaterialFts, searchMaterialsFts } = require("./ftsIndex");
const {
  upsertMaterialVector,
  knowledgeVectorNamespace,
} = require("./vectorIndex");
const { reinforceSalience } = require("./salience");
const { CLASSIFICATION, REVIEW_GATED_CLASSIFICATIONS } = require("./constants");

const VALID_KINDS = new Set([
  "fact",
  "decision",
  "concept",
  "procedure",
  "lesson",
  "requirement",
]);
// AI ingestion may never auto-promote directly to CONFIRMED without human review
const ALLOWED_INGESTION_STATUSES = new Set(["IDEA", "PROPOSED"]);

/**
 * Returns true if an error reflects a transient SQLite lock/timeout condition
 * worth retrying briefly before failing the background run.
 * @param {unknown} error
 * @returns {boolean}
 */
function isTransientSqliteError(error) {
  const msg = String(error?.message || error || "").toLowerCase();
  return (
    msg.includes("timed out during query execution") ||
    msg.includes("sqlite_busy") ||
    msg.includes("database is locked") ||
    msg.includes("database table is locked")
  );
}

/**
 * Execute a Prisma operation with bounded backoff retries on transient SQLite locks.
 * @template T
 * @param {() => Promise<T>} operation
 * @param {{ attempts?: number, baseDelayMs?: number }} [opts]
 * @returns {Promise<T>}
 */
async function withSqliteRetry(
  operation,
  { attempts = 3, baseDelayMs = 150 } = {}
) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientSqliteError(error) || attempt === attempts) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * attempt)
      );
    }
  }
  throw lastError;
}

/** @type {Map<number, any>} */
const workspaceQueues = new Map();

function getWorkspaceQueue(workspaceId) {
  if (!workspaceQueues.has(workspaceId)) {
    workspaceQueues.set(workspaceId, new PQueue({ concurrency: 1 }));
  }
  return workspaceQueues.get(workspaceId);
}

/**
 * Extract and repair JSON from potentially fenced or noisy LLM text (e.g. AgentCli).
 * @param {string} rawText
 * @returns {object|null}
 */
function parseAnalyzerJson(rawText = "") {
  const text = String(rawText || "").trim();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    // Fall through
  }

  // Try extracting fenced ```json ... ``` block and repairing it first
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(jsonrepair(fenceMatch[1].trim()));
    } catch {
      // Fall through
    }
  }

  try {
    const candidates = extractJson(text);
    if (Array.isArray(candidates) && candidates.length > 0) {
      return candidates[0];
    }
  } catch {
    // Fall through
  }

  try {
    return JSON.parse(jsonrepair(text));
  } catch {
    return null;
  }
}

async function retrieveCandidateMaterials(workspace, queryText, llmConnector) {
  const publicIdSet = new Set();

  try {
    const ftsIds = await searchMaterialsFts(workspace.id, queryText, 10);
    ftsIds.forEach((id) => publicIdSet.add(id));
  } catch {
    // Non-fatal if FTS query has no valid tokens
  }

  try {
    const vectorDB = getVectorDbClass();
    if (typeof vectorDB.performSimilaritySearch === "function") {
      const { sources = [] } = await vectorDB.performSimilaritySearch({
        namespace: knowledgeVectorNamespace(workspace.id),
        input: queryText,
        LLMConnector: llmConnector,
        similarityThreshold: 0.25,
        topN: 8,
        rerank: false,
      });
      for (const src of sources) {
        if (src?.id && /^MAT-[A-F0-9]{8}$/i.test(src.id)) {
          publicIdSet.add(src.id);
        }
      }
    }
  } catch {
    // Non-fatal if vector namespace does not exist yet
  }

  if (publicIdSet.size === 0) return [];

  return prisma.knowledge_materials.findMany({
    where: {
      workspaceId: workspace.id,
      archivedAt: null,
      publicId: { in: Array.from(publicIdSet) },
    },
    take: 10,
  });
}

function buildIngestionPrompt(rawContent, candidates = []) {
  const candidateBlock =
    candidates.length > 0
      ? `\nExisting Workspace Materials for comparison:\n${candidates
          .map(
            (c) =>
              `- [${c.publicId}] (${c.kind}/${c.status || "UNSET"}) ${c.title}: ${c.content}`
          )
          .join("\n")}\n`
      : "\nNo existing candidate Materials found.\n";

  return [
    {
      role: "system",
      content: `You are a Knowledge Memory analyzer. Decompose the user's intentional learning input into one or more atomic, self-contained Materials and compare against existing candidates.
Return ONLY valid JSON matching this exact schema:
{
  "materials": [
    {
      "title": "Short concise title (max 80 chars)",
      "content": "Self-contained, clear statement of the knowledge",
      "kind": "fact | decision | concept | procedure | lesson | requirement",
      "status": "IDEA | PROPOSED",
      "classification": "new | semantic_duplicate | extension | contradiction | evolution | uncertain",
      "matchedPublicId": "MAT-XXXXXXXX or null",
      "reasoning": "Brief reason if contradiction/evolution/uncertain"
    }
  ]
}
Rules:
- Never output CONFIRMED, SUPERSEDED, or REJECTED.
- Use "semantic_duplicate" with the exact matchedPublicId ONLY when the meaning is truly equivalent to an existing Material.
- Do not over-split a single coherent thought.
- Preserve the user's original language.${candidateBlock}`,
    },
    {
      role: "user",
      content: rawContent,
    },
  ];
}

function normalizeExtractedMaterials(parsed, fallbackContent) {
  const rawList = Array.isArray(parsed?.materials) ? parsed.materials : [];
  if (rawList.length === 0) {
    const trimmed = String(fallbackContent || "").trim();
    return [
      {
        title: trimmed.slice(0, 80),
        content: trimmed,
        kind: "fact",
        status: "PROPOSED",
        classification: "new",
        matchedPublicId: null,
      },
    ];
  }

  return rawList
    .filter((m) => m && typeof m.content === "string" && m.content.trim())
    .map((m) => {
      const content = m.content.trim();
      const title =
        typeof m.title === "string" && m.title.trim()
          ? m.title.trim().slice(0, 120)
          : content.slice(0, 80);
      const kind = VALID_KINDS.has(m.kind) ? m.kind : "fact";
      const status = ALLOWED_INGESTION_STATUSES.has(m.status)
        ? m.status
        : "PROPOSED";
      const classification =
        typeof m.classification === "string" ? m.classification : "new";
      const matchedPublicId =
        typeof m.matchedPublicId === "string" && m.matchedPublicId.trim()
          ? m.matchedPublicId.trim()
          : null;
      const reasoning =
        typeof m.reasoning === "string" && m.reasoning.trim()
          ? m.reasoning.trim()
          : null;
      return {
        title,
        content,
        kind,
        status,
        classification,
        matchedPublicId,
        reasoning,
      };
    });
}

async function reinforceExistingMaterial(material, rawInputId) {
  const updated = await prisma.knowledge_materials.update({
    where: { id: material.id },
    data: {
      reinforcementCount: { increment: 1 },
      salience: reinforceSalience(material.salience),
      lastUsedAt: new Date(),
    },
  });

  await prisma.knowledge_material_sources.upsert({
    where: {
      materialId_rawInputId: {
        materialId: material.id,
        rawInputId,
      },
    },
    create: {
      materialId: material.id,
      rawInputId,
    },
    update: {},
  });

  return {
    id: updated.id,
    publicId: updated.publicId,
    title: updated.title,
    kind: updated.kind,
    status: updated.status,
    salience: updated.salience,
    reinforcementCount: updated.reinforcementCount,
  };
}

async function processIngestionRun(runId) {
  try {
    const run = await withSqliteRetry(() =>
      prisma.knowledge_ingestion_runs.findUnique({
        where: { id: runId },
        include: { rawInput: true, workspace: true },
      })
    );
    if (!run || !run.rawInput || !run.workspace) return null;

    await withSqliteRetry(() =>
      prisma.knowledge_ingestion_runs.update({
        where: { id: runId },
        data: {
          status: "running",
          attempts: { increment: 1 },
          errorMessage: null,
        },
      })
    );

    // Step 1: Exact SHA-256 duplicate short-circuit (zero LLM calls)
    const priorExactInputs = await prisma.knowledge_raw_inputs.findMany({
      where: {
        workspaceId: run.workspaceId,
        contentHash: run.rawInput.contentHash,
        id: { not: run.rawInputId },
      },
      include: {
        materialLinks: {
          include: { material: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    const exactMaterialsMap = new Map();
    for (const prior of priorExactInputs) {
      for (const link of prior.materialLinks) {
        if (link.material && !link.material.archivedAt) {
          exactMaterialsMap.set(link.material.id, link.material);
        }
      }
    }

    if (exactMaterialsMap.size > 0) {
      const reinforcedMaterials = [];
      for (const mat of exactMaterialsMap.values()) {
        reinforcedMaterials.push(
          await reinforceExistingMaterial(mat, run.rawInputId)
        );
      }

      return await prisma.knowledge_ingestion_runs.update({
        where: { id: runId },
        data: {
          status: "completed",
          resultSummaryJson: JSON.stringify({
            exactDuplicate: true,
            createdMaterials: [],
            reinforcedMaterials,
            pendingActions: [],
          }),
          completedAt: new Date(),
        },
      });
    }

    // Step 2: Resolve LLM & retrieve hybrid candidates (FTS5 + isolated vector namespace)
    const { connector: llmConnector } = await resolveProviderConnector({
      workspace: run.workspace,
      prompt: run.rawInput.content,
    });
    const candidates = await retrieveCandidateMaterials(
      run.workspace,
      run.rawInput.content,
      llmConnector
    );

    // Step 3: Consolidated LLM analysis with JSON repair retry (ADR-0003)
    const completion = await llmConnector.getChatCompletion(
      buildIngestionPrompt(run.rawInput.content, candidates),
      { temperature: 0.1 }
    );
    const responseText =
      typeof completion === "string"
        ? completion
        : completion?.textResponse || "";
    let parsed = parseAnalyzerJson(responseText);

    if (!parsed && responseText.trim()) {
      try {
        const repairCompletion = await llmConnector.getChatCompletion(
          [
            {
              role: "system",
              content:
                'You are a strict JSON repairer. Return ONLY valid JSON matching {"materials":[{"title":"...","content":"...","kind":"fact|decision|concept|procedure|lesson|requirement","classification":"new|semantic_duplicate|contradiction|evolution|uncertain","matchedPublicId":null,"relationshipType":null,"reasoning":"..."}]} with no markdown fences or prose.',
            },
            {
              role: "user",
              content: `Repair this malformed JSON output into the required schema:\n${responseText.slice(0, 4000)}`,
            },
          ],
          { temperature: 0 }
        );
        const repairedText =
          typeof repairCompletion === "string"
            ? repairCompletion
            : repairCompletion?.textResponse || "";
        parsed = parseAnalyzerJson(repairedText);
      } catch (repairErr) {
        console.warn(
          "[KnowledgeMemory] JSON repair retry failed:",
          repairErr.message
        );
      }
    }

    const extracted = normalizeExtractedMaterials(parsed, run.rawInput.content);

    const createdMaterials = [];
    const reinforcedMaterials = [];
    const pendingActions = [];

    for (const item of extracted) {
      let matched = null;
      if (item.matchedPublicId) {
        matched = await prisma.knowledge_materials.findFirst({
          where: {
            workspaceId: run.workspaceId,
            publicId: item.matchedPublicId,
            archivedAt: null,
          },
        });
      }

      if (
        item.classification === CLASSIFICATION.SEMANTIC_DUPLICATE &&
        matched
      ) {
        reinforcedMaterials.push(
          await reinforceExistingMaterial(matched, run.rawInputId)
        );
        continue;
      }

      if (REVIEW_GATED_CLASSIFICATIONS.has(item.classification)) {
        const actionType =
          item.classification === "contradiction"
            ? "resolve_contradiction"
            : item.classification === "evolution"
              ? "accept_evolution"
              : "merge_duplicate";

        const pending = await prisma.knowledge_pending_actions.create({
          data: {
            workspaceId: run.workspaceId,
            ingestionRunId: run.id,
            rawInputId: run.rawInputId,
            actionType,
            status: "pending",
            targetMaterialId: matched?.id ?? null,
            payloadJson: JSON.stringify({
              title: item.title,
              content: item.content,
              kind: item.kind,
              status: item.status,
              classification: item.classification,
              matchedPublicId: matched?.publicId ?? item.matchedPublicId,
            }),
            reasoning: item.reasoning,
          },
        });

        pendingActions.push({
          id: pending.id,
          actionType: pending.actionType,
          targetPublicId: matched?.publicId ?? null,
          title: item.title,
        });
        continue;
      }

      const publicId = generateMaterialPublicId();
      const normalizedContent = normalizeVietnamese(
        `${item.title} ${item.content}`
      );
      const material = await prisma.knowledge_materials.create({
        data: {
          publicId,
          workspaceId: run.workspaceId,
          title: item.title,
          content: item.content,
          normalizedContent,
          kind: item.kind,
          status: item.status,
          createdByUserId: run.rawInput.userId,
          sourceLinks: {
            create: { rawInputId: run.rawInputId },
          },
        },
      });

      if (item.classification === "extension" && matched) {
        await prisma.knowledge_relationships.upsert({
          where: {
            fromMaterialId_toMaterialId_type: {
              fromMaterialId: material.id,
              toMaterialId: matched.id,
              type: "EXTENDS",
            },
          },
          create: {
            workspaceId: run.workspaceId,
            fromMaterialId: material.id,
            toMaterialId: matched.id,
            type: "EXTENDS",
            origin: "ai_inferred",
            note: item.reasoning,
          },
          update: {},
        });
      }

      await upsertMaterialFts(material);
      await upsertMaterialVector(material);
      createdMaterials.push({
        id: material.id,
        publicId: material.publicId,
        title: material.title,
        kind: material.kind,
        status: material.status,
      });
    }

    return await withSqliteRetry(() =>
      prisma.knowledge_ingestion_runs.update({
        where: { id: runId },
        data: {
          status: "completed",
          resultSummaryJson: JSON.stringify({
            exactDuplicate: false,
            createdMaterials,
            reinforcedMaterials,
            pendingActions,
          }),
          completedAt: new Date(),
        },
      })
    );
  } catch (error) {
    console.error(
      `[KnowledgeMemory] Ingestion run #${runId} failed:`,
      error?.message || error
    );
    try {
      return await withSqliteRetry(() =>
        prisma.knowledge_ingestion_runs.update({
          where: { id: runId },
          data: {
            status: "failed",
            errorMessage: error?.message || "Knowledge ingestion failed.",
            completedAt: new Date(),
          },
        })
      );
    } catch (persistError) {
      console.error(
        `[KnowledgeMemory] Failed to persist error status for run #${runId}:`,
        persistError?.message || persistError
      );
      return null;
    }
  }
}

/**
 * Synchronously persist an immutable Raw Input + queued Ingestion Run,
 * then schedule asynchronous processing on the Workspace's sequential queue.
 */
async function submitRawInput({
  workspace,
  user = null,
  content = "",
  triggerType = "slash_learn",
  sourceChatId = null,
}) {
  const trimmed = String(content || "").trim();
  if (!trimmed) {
    throw new Error("Learning content must not be empty.");
  }

  const contentHash = sha256Content(trimmed);
  const { rawInput, run } = await prisma.$transaction(async (tx) => {
    const createdRawInput = await tx.knowledge_raw_inputs.create({
      data: {
        workspaceId: workspace.id,
        userId: user?.id ?? null,
        sourceChatId,
        content: trimmed,
        contentHash,
        triggerType,
      },
    });

    const createdRun = await tx.knowledge_ingestion_runs.create({
      data: {
        workspaceId: workspace.id,
        rawInputId: createdRawInput.id,
        status: "queued",
        provider:
          workspace.knowledgeAnalysisProvider || workspace.chatProvider || null,
        model: workspace.knowledgeAnalysisModel || workspace.chatModel || null,
      },
    });

    return { rawInput: createdRawInput, run: createdRun };
  });

  const queue = getWorkspaceQueue(workspace.id);
  queue
    .add(() => processIngestionRun(run.id))
    .catch((err) =>
      console.error(
        `[KnowledgeMemory] Unhandled queue error for run #${run.id}:`,
        err?.message || err
      )
    );

  return { rawInput, run };
}

/**
 * Idempotently retry a failed Ingestion Run in the given Workspace.
 */
async function retryIngestionRun(workspaceId, runId) {
  const existing = await prisma.knowledge_ingestion_runs.findFirst({
    where: { id: runId, workspaceId },
  });
  if (!existing) return null;
  if (existing.status !== "failed") return existing;

  const updated = await prisma.knowledge_ingestion_runs.update({
    where: { id: runId },
    data: {
      status: "queued",
      errorMessage: null,
      completedAt: null,
    },
  });

  const queue = getWorkspaceQueue(workspaceId);
  queue
    .add(() => processIngestionRun(updated.id))
    .catch((err) =>
      console.error(
        `[KnowledgeMemory] Unhandled queue retry error for run #${updated.id}:`,
        err?.message || err
      )
    );
  return updated;
}

module.exports = {
  submitRawInput,
  retryIngestionRun,
  processIngestionRun,
  parseAnalyzerJson,
};
