const PQueue = require("p-queue").default || require("p-queue");
const extractJson = require("extract-json-from-string");
const { jsonrepair } = require("jsonrepair");
const prisma = require("../prisma");
const { resolveProviderConnector } = require("../helpers");
const {
  normalizeVietnamese,
  sha256Content,
  generateMaterialPublicId,
} = require("./textNormalize");
const { upsertMaterialFts } = require("./ftsIndex");
const { upsertMaterialVector } = require("./vectorIndex");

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
    // Fall through to extraction + repair
  }

  try {
    const candidates = extractJson(text);
    if (Array.isArray(candidates) && candidates.length > 0) {
      return candidates[0];
    }
  } catch {
    // Fall through to jsonrepair
  }

  try {
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(jsonrepair(cleaned));
  } catch {
    return null;
  }
}

function buildIngestionPrompt(rawContent) {
  return [
    {
      role: "system",
      content: `You are a Knowledge Memory analyzer. Decompose the user's intentional learning input into one or more atomic, self-contained Materials.
Return ONLY valid JSON matching this exact schema:
{
  "materials": [
    {
      "title": "Short concise title (max 80 chars)",
      "content": "Self-contained, clear statement of the knowledge",
      "kind": "fact | decision | concept | procedure | lesson | requirement",
      "status": "IDEA | PROPOSED"
    }
  ]
}
Rules:
- Never output CONFIRMED, SUPERSEDED, or REJECTED.
- Do not over-split a single coherent thought.
- Preserve the user's original language.`,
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
      return { title, content, kind, status };
    });
}

async function processIngestionRun(runId) {
  const run = await prisma.knowledge_ingestion_runs.findUnique({
    where: { id: runId },
    include: { rawInput: true, workspace: true },
  });
  if (!run || !run.rawInput || !run.workspace) return null;

  await prisma.knowledge_ingestion_runs.update({
    where: { id: runId },
    data: {
      status: "running",
      attempts: { increment: 1 },
      errorMessage: null,
    },
  });

  try {
    const { connector: llmConnector } = await resolveProviderConnector({
      workspace: run.workspace,
      prompt: run.rawInput.content,
    });

    const completion = await llmConnector.getChatCompletion(
      buildIngestionPrompt(run.rawInput.content),
      { temperature: 0.1 }
    );
    const responseText =
      typeof completion === "string"
        ? completion
        : completion?.textResponse || "";
    const parsed = parseAnalyzerJson(responseText);
    const extracted = normalizeExtractedMaterials(parsed, run.rawInput.content);

    const createdMaterials = [];
    for (const item of extracted) {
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

    const resultSummary = {
      createdMaterials,
      reinforcedMaterials: [],
      pendingActions: [],
    };

    return await prisma.knowledge_ingestion_runs.update({
      where: { id: runId },
      data: {
        status: "completed",
        resultSummaryJson: JSON.stringify(resultSummary),
        completedAt: new Date(),
      },
    });
  } catch (error) {
    return await prisma.knowledge_ingestion_runs.update({
      where: { id: runId },
      data: {
        status: "failed",
        errorMessage: error?.message || "Knowledge ingestion failed.",
        completedAt: new Date(),
      },
    });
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
        provider: workspace.knowledgeAnalysisProvider || workspace.chatProvider || null,
        model: workspace.knowledgeAnalysisModel || workspace.chatModel || null,
      },
    });

    return { rawInput: createdRawInput, run: createdRun };
  });

  const queue = getWorkspaceQueue(workspace.id);
  queue.add(() => processIngestionRun(run.id));

  return { rawInput, run };
}

module.exports = {
  submitRawInput,
  processIngestionRun,
  parseAnalyzerJson,
};
