/* eslint-env jest */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const { EventEmitter } = require("events");
const { Readable } = require("stream");
const express = require("express");

// Create an isolated SQLite DB per test suite so Prisma + real SQLite FTS5 run end-to-end
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "km-test-"));
const testDbPath = path.join(tmpDir, "test.db");
const testDbUrl = `file:${testDbPath}`;

// Apply exact Prisma schema to the isolated empty SQLite test DB
execSync(
  `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script | sqlite3 "${testDbPath}"`,
  {
    cwd: path.resolve(__dirname, "../../"),
    stdio: "pipe",
  }
);

const { PrismaClient } = require("@prisma/client");
const mockTestPrisma = new PrismaClient({
  datasources: { db: { url: testDbUrl } },
});

// Wire mockTestPrisma into server/utils/prisma
jest.mock("../../utils/prisma", () => mockTestPrisma);

// Mock auth/session middlewares to keep the HTTP seam focused on Knowledge Memory behavior
jest.mock("../../utils/middleware/validatedRequest", () => ({
  validatedRequest: (_req, _res, next) => next(),
}));
jest.mock("../../utils/middleware/multiUserProtected", () => ({
  flexUserRoleValid: () => (_req, _res, next) => next(),
  ROLES: { all: "all", admin: "admin", manager: "manager", default: "default" },
}));
let mockCurrentUser = null;
let mockIsMultiUser = false;

jest.mock("../../utils/http", () => ({
  reqBody: (req) => req.body || {},
  userFromSession: async () => mockCurrentUser,
  multiUserMode: () => mockIsMultiUser,
}));
jest.mock("../../utils/middleware/validWorkspace", () => ({
  validWorkspaceSlug: async (req, res, next) => {
    const ws = await mockTestPrisma.workspaces.findUnique({
      where: { slug: req.params.slug },
    });
    if (!ws) return res.sendStatus(404);
    res.locals.workspace = ws;
    next();
  },
}));

// In-memory Vector DB stub implementing the namespace contract
const vectorStore = new Map();
const mockVectorDb = {
  addDocumentToNamespace: jest.fn(async (namespace, documentData) => {
    if (!vectorStore.has(namespace)) vectorStore.set(namespace, []);
    vectorStore.get(namespace).push(documentData);
    return { vectorized: true, error: null };
  }),
  deleteDocumentFromNamespace: jest.fn(async (namespace, docId) => {
    const list = vectorStore.get(namespace) || [];
    vectorStore.set(
      namespace,
      list.filter((d) => d.docId !== docId)
    );
    return true;
  }),
  performSimilaritySearch: jest.fn(async ({ namespace }) => {
    const list = vectorStore.get(namespace) || [];
    return {
      contextTexts: list.map((d) => d.pageContent),
      sources: list.map((d) => ({ title: d.title, id: d.docId })),
    };
  }),
};

// Mock LLM Connector for Knowledge Memory analysis
const mockLlmConnector = {
  getChatCompletion: jest.fn(async () => ({
    textResponse: JSON.stringify({
      materials: [
        {
          title: "Primary database choice",
          content: "The backend uses SQLite with FTS5 for local storage.",
          kind: "decision",
          status: "PROPOSED",
          classification: "new",
        },
      ],
    }),
  })),
};

jest.mock("../../utils/helpers", () => ({
  ...jest.requireActual("../../utils/helpers"),
  getVectorDbClass: () => mockVectorDb,
  resolveProviderConnector: jest.fn(async () => ({
    connector: mockLlmConnector,
  })),
}));

const { knowledgeMemoryEndpoints } = require("../../endpoints/knowledgeMemory");
const {
  VALID_COMMANDS,
  grepCommand,
  chatPrompt,
} = require("../../utils/chats");

function buildTestApp() {
  const app = express();
  knowledgeMemoryEndpoints(app);
  return app;
}

function request(app, method, urlPath, body = null) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method.toUpperCase();
    req.url = urlPath;
    req.headers = {};
    req.body = body || {};
    req.connection = { remoteAddress: "127.0.0.1", destroy: () => {} };
    req.socket = req.connection;

    const res = new EventEmitter();
    res.statusCode = 200;
    res.locals = {};
    res._headers = {};
    res.setHeader = (k, v) => {
      res._headers[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => res._headers[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete res._headers[k.toLowerCase()];
    };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (obj) => {
      res.end(JSON.stringify(obj));
      return res;
    };
    res.send = (data) => {
      res.end(typeof data === "string" ? data : JSON.stringify(data));
      return res;
    };
    res.sendStatus = (code) => {
      res.statusCode = code;
      res.end(String(code));
      return res;
    };
    let chunks = "";
    res.write = (chunk) => {
      chunks += chunk;
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks += chunk;
      res.writableEnded = true;
      res.emit("finish");
      try {
        resolve({ status: res.statusCode, body: JSON.parse(chunks) });
      } catch {
        resolve({ status: res.statusCode, body: chunks });
      }
    };

    app.handle(req, res, (err) => {
      if (err) reject(err);
    });
  });
}

async function waitForRunComplete(app, slug, runId, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await request(
      app,
      "GET",
      `/workspaces/${slug}/knowledge/runs/${runId}`
    );
    if (
      res.status === 200 &&
      (res.body.run?.status === "completed" || res.body.run?.status === "failed")
    ) {
      return res.body.run;
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`Timed out waiting for ingestion run ${runId}`);
}

describe("Knowledge Memory — Ticket 01 Core Intentional Learning & Drawer", () => {
  let app;
  let wsA;
  let wsB;

  beforeAll(async () => {
    app = buildTestApp();
    wsA = await mockTestPrisma.workspaces.create({
      data: { name: "Alpha Workspace", slug: "alpha-ws" },
    });
    wsB = await mockTestPrisma.workspaces.create({
      data: { name: "Beta Workspace", slug: "beta-ws" },
    });
  });

  beforeEach(() => {
    vectorStore.clear();
    mockCurrentUser = null;
    mockIsMultiUser = false;
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await mockTestPrisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("synchronously persists immutable Raw Input, asynchronously creates Material indexed in FTS5 + isolated vector namespace, and isolates Workspaces", async () => {
    const submitRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      {
        content: "We decided to use SQLite with FTS5 for local storage.",
        triggerType: "composer_toggle",
      }
    );

    expect(submitRes.status).toBe(202);
    expect(submitRes.body.rawInput).toBeDefined();
    expect(submitRes.body.rawInput.content).toBe(
      "We decided to use SQLite with FTS5 for local storage."
    );
    expect(submitRes.body.rawInput.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(submitRes.body.run).toBeDefined();
    expect(["queued", "running", "completed"]).toContain(
      submitRes.body.run.status
    );

    const finishedRun = await waitForRunComplete(
      app,
      wsA.slug,
      submitRes.body.run.id
    );
    expect(finishedRun.status).toBe("completed");
    expect(finishedRun.resultSummary.createdMaterials).toHaveLength(1);

    const createdPublicId = finishedRun.resultSummary.createdMaterials[0].publicId;
    expect(createdPublicId).toMatch(/^MAT-[A-F0-9]{8}$/);

    // Verify isolated vector namespace km_ws_<workspaceId> was used, NOT wsA.slug
    expect(vectorStore.has(`km_ws_${wsA.id}`)).toBe(true);
    expect(vectorStore.has(wsA.slug)).toBe(false);

    // List Materials in Workspace A
    const listARes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/materials?q=SQLite`
    );
    expect(listARes.status).toBe(200);
    expect(listARes.body.materials).toHaveLength(1);
    expect(listARes.body.materials[0].publicId).toBe(createdPublicId);
    expect(listARes.body.materials[0].status).toBe("PROPOSED");

    // Workspace B must be completely isolated
    const listBRes = await request(
      app,
      "GET",
      `/workspaces/${wsB.slug}/knowledge/materials`
    );
    expect(listBRes.status).toBe(200);
    expect(listBRes.body.materials).toHaveLength(0);
  });

  it("handles /learn and /remember slash commands without blocking chat and ignores regular messages", async () => {
    expect(await grepCommand("/learn Always validate inputs")).toBe("/learn");
    expect(await grepCommand("/remember Use strict CSP headers")).toBe(
      "/remember"
    );
    expect(await grepCommand("What is the weather today?")).toBe(
      "What is the weather today?"
    );

    const cmdResult = await VALID_COMMANDS["/learn"](
      wsA,
      "/learn Always validate inputs at the boundary",
      "msg-uuid-1",
      null,
      null
    );

    expect(cmdResult.error).toBe(false);
    expect(cmdResult.action).toBe("knowledge_learn");
    expect(cmdResult.knowledgeIngestionRunId).toBeDefined();

    const finishedRun = await waitForRunComplete(
      app,
      wsA.slug,
      cmdResult.knowledgeIngestionRunId
    );
    expect(finishedRun.status).toBe("completed");
  });

  it("short-circuits exact SHA-256 duplicates without calling LLM and reinforces Salience", async () => {
    const content = "Hệ thống ưu tiên lưu trữ cục bộ bằng SQLite.";
    mockLlmConnector.getChatCompletion.mockResolvedValueOnce({
      textResponse: JSON.stringify({
        materials: [
          {
            title: "Lưu trữ cục bộ",
            content,
            kind: "decision",
            status: "PROPOSED",
            classification: "new",
          },
        ],
      }),
    });
    const first = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      { content, triggerType: "slash_learn" }
    );
    expect(first.status).toBe(202);
    const firstRun = await waitForRunComplete(app, wsA.slug, first.body.run.id);
    expect(firstRun.status).toBe("completed");
    expect(mockLlmConnector.getChatCompletion).toHaveBeenCalledTimes(1);

    mockLlmConnector.getChatCompletion.mockClear();

    // Submit exact same content again
    const second = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      { content, triggerType: "slash_learn" }
    );
    expect(second.status).toBe(202);
    const secondRun = await waitForRunComplete(
      app,
      wsA.slug,
      second.body.run.id
    );
    expect(secondRun.status).toBe("completed");
    expect(mockLlmConnector.getChatCompletion).not.toHaveBeenCalled();
    expect(secondRun.resultSummary.reinforcedMaterials.length).toBeGreaterThan(0);

    // Search with unaccented Vietnamese query via FTS5
    const searchRes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/materials?q=luu+tru+cuc+bo`
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.materials.length).toBeGreaterThan(0);
    const reinforced = searchRes.body.materials.find(
      (m) =>
        m.publicId === secondRun.resultSummary.reinforcedMaterials[0].publicId
    );
    expect(reinforced.reinforcementCount).toBeGreaterThanOrEqual(2);
    expect(reinforced.salience).toBeGreaterThan(1.0);
  });

  it("recovers from malformed/fenced JSON (AgentCli) and handles semantic_duplicate reinforcement", async () => {
    const existingList = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/materials`
    );
    const existingPublicId = existingList.body.materials[0].publicId;

    // Simulate AgentCli fenced + slightly malformed JSON (trailing comma)
    mockLlmConnector.getChatCompletion.mockResolvedValueOnce({
      textResponse: `Here is the analysis:\n\`\`\`json\n{\n  "materials": [\n    {\n      "title": "Primary database",\n      "content": "SQLite with FTS5 is our local DB",\n      "kind": "decision",\n      "status": "PROPOSED",\n      "classification": "semantic_duplicate",\n      "matchedPublicId": "${existingPublicId}",\n    }\n  ]\n}\n\`\`\``,
    });

    const res = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      {
        content: "We use SQLite + FTS5 locally as our primary database.",
        triggerType: "message_action",
      }
    );
    const run = await waitForRunComplete(app, wsA.slug, res.body.run.id);
    expect(run.status).toBe("completed");
    expect(run.resultSummary.createdMaterials).toHaveLength(0);
    expect(run.resultSummary.reinforcedMaterials).toHaveLength(1);
    expect(run.resultSummary.reinforcedMaterials[0].publicId).toBe(
      existingPublicId
    );
  });

  it("retries failed Ingestion Runs idempotently without creating duplicate Materials", async () => {
    mockLlmConnector.getChatCompletion.mockRejectedValueOnce(
      new Error("CLI timeout")
    );

    const submit = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      {
        content: "Retry test unique knowledge statement 9981",
        triggerType: "slash_learn",
      }
    );
    const failedRun = await waitForRunComplete(
      app,
      wsA.slug,
      submit.body.run.id
    );
    expect(failedRun.status).toBe("failed");
    expect(failedRun.errorMessage).toContain("CLI timeout");

    // Retry should succeed
    const retryRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/runs/${failedRun.id}/retry`
    );
    expect(retryRes.status).toBe(202);
    const retriedRun = await waitForRunComplete(
      app,
      wsA.slug,
      failedRun.id
    );
    expect(retriedRun.status).toBe("completed");
    expect(retriedRun.resultSummary.createdMaterials).toHaveLength(1);
  });

  it("applies time decay to unconfirmed Materials while preserving Decay Floor for CONFIRMED/pinned Materials", () => {
    const {
      computeEffectiveSalience,
      DECAY_FLOOR,
    } = require("../../utils/knowledgeMemory/salience");
    const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

    const oldIdea = computeEffectiveSalience({
      salience: 1.0,
      status: "IDEA",
      pinned: false,
      lastUsedAt: oneYearAgo,
      updatedAt: oneYearAgo,
    });
    const oldConfirmed = computeEffectiveSalience({
      salience: 1.0,
      status: "CONFIRMED",
      pinned: false,
      lastUsedAt: oneYearAgo,
      updatedAt: oneYearAgo,
    });
    const oldPinned = computeEffectiveSalience({
      salience: 1.0,
      status: "IDEA",
      pinned: true,
      lastUsedAt: oneYearAgo,
      updatedAt: oneYearAgo,
    });

    expect(oldIdea).toBeLessThan(DECAY_FLOOR);
    expect(oldConfirmed).toBeGreaterThanOrEqual(DECAY_FLOOR);
    expect(oldPinned).toBeGreaterThanOrEqual(DECAY_FLOOR);
  });

  it("routes contradictions against CONFIRMED Materials to Review Queue and resolves via Accept Evolution, Keep Both, and Reject with RBAC", async () => {
    // Seed a CONFIRMED Material in wsA
    const confirmedMat = await mockTestPrisma.knowledge_materials.create({
      data: {
        publicId: "MAT-CONF0001",
        workspaceId: wsA.id,
        title: "Local Storage Engine",
        content: "We store all local knowledge in SQLite.",
        normalizedContent: "local storage engine we store all local knowledge in sqlite",
        kind: "decision",
        status: "CONFIRMED",
      },
    });
    vectorStore.set(`km_ws_${wsA.id}`, [
      { docId: confirmedMat.publicId, title: confirmedMat.title, pageContent: confirmedMat.content },
    ]);

    // Submit contradicting input
    mockLlmConnector.getChatCompletion.mockResolvedValueOnce({
      textResponse: JSON.stringify({
        materials: [
          {
            title: "Cloud Storage Engine",
            content: "Migrate all knowledge storage to MongoDB Atlas.",
            kind: "decision",
            status: "PROPOSED",
            classification: "contradiction",
            matchedPublicId: "MAT-CONF0001",
            reasoning: "Directly contradicts the confirmed SQLite decision.",
          },
        ],
      }),
    });

    const submit = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/learn`,
      { content: "Switch all storage to MongoDB Atlas." }
    );
    const run = await waitForRunComplete(app, wsA.slug, submit.body.run.id);
    expect(run.status).toBe("completed");
    expect(run.resultSummary.createdMaterials).toHaveLength(0);
    expect(run.resultSummary.pendingActions).toHaveLength(1);

    // Original CONFIRMED Material must remain untouched
    const stillConfirmed = await mockTestPrisma.knowledge_materials.findUnique({
      where: { publicId: "MAT-CONF0001" },
    });
    expect(stillConfirmed.status).toBe("CONFIRMED");

    // Fetch Review Queue
    const queueRes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/review-queue`
    );
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.pendingCount).toBe(1);
    const actionId = queueRes.body.actions[0].id;

    // Multi-user RBAC: default user is blocked (403) when knowledgeAllowMemberReview is false
    mockIsMultiUser = true;
    mockCurrentUser = { id: 42, role: "default" };
    const forbiddenRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/review-queue/${actionId}/resolve`,
      { decision: "accept_evolution" }
    );
    expect(forbiddenRes.status).toBe(403);

    // Admin resolves via accept_evolution
    mockCurrentUser = { id: 1, role: "admin" };
    const resolveRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/review-queue/${actionId}/resolve`,
      { decision: "accept_evolution", note: "Approved cloud migration" }
    );
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.material.status).toBe("CONFIRMED");

    // Prior Material is now SUPERSEDED and removed from active vector index
    const oldAfter = await mockTestPrisma.knowledge_materials.findUnique({
      where: { publicId: "MAT-CONF0001" },
    });
    expect(oldAfter.status).toBe("SUPERSEDED");
    const activeVecIds = (vectorStore.get(`km_ws_${wsA.id}`) || []).map((d) => d.docId);
    expect(activeVecIds).not.toContain("MAT-CONF0001");
    expect(activeVecIds).toContain(resolveRes.body.material.publicId);

    // Confirmed SUPERSEDES relationship exists
    const rels = await mockTestPrisma.knowledge_relationships.findMany({
      where: {
        workspaceId: wsA.id,
        fromMaterialId: resolveRes.body.material.id,
        toMaterialId: confirmedMat.id,
        type: "SUPERSEDES",
      },
    });
    expect(rels).toHaveLength(1);
    expect(rels[0].origin).toBe("human_confirmed");
  });

  it("injects grounded Associative Recall, excludes SUPERSEDED by default, and surfaces SUPERSEDED lineage on Historical Recall", async () => {
    const { upsertMaterialFts } = require("../../utils/knowledgeMemory/ftsIndex");

    // Create a linked Material that DEPENDS_ON the new CONFIRMED Cloud Storage Engine
    const activeMats = await mockTestPrisma.knowledge_materials.findMany({
      where: { workspaceId: wsA.id, status: "CONFIRMED" },
    });
    const cloudMat = activeMats.find((m) => m.title === "Cloud Storage Engine");
    expect(cloudMat).toBeDefined();

    const depMat = await mockTestPrisma.knowledge_materials.create({
      data: {
        publicId: "MAT-DEP00001",
        workspaceId: wsA.id,
        title: "Atlas Connection Pool",
        content: "Keep connection pool maxSize at 20 for serverless functions.",
        normalizedContent:
          "atlas connection pool keep connection pool maxsize at 20 for serverless functions",
        kind: "procedure",
        status: "CONFIRMED",
      },
    });
    await upsertMaterialFts(depMat);

    await mockTestPrisma.knowledge_relationships.create({
      data: {
        workspaceId: wsA.id,
        fromMaterialId: depMat.id,
        toMaterialId: cloudMat.id,
        type: "DEPENDS_ON",
        origin: "human_confirmed",
      },
    });

    // 1. Default current-state query: should include cloudMat + 1-hop depMat, and EXCLUDE SUPERSEDED MAT-CONF0001
    const defaultPrompt = await chatPrompt(wsA, null, {
      prompt: "What storage engine do we use?",
    });
    expect(defaultPrompt).toContain("Knowledge Memory");
    expect(defaultPrompt).toContain(cloudMat.publicId);
    expect(defaultPrompt).toContain("MAT-DEP00001"); // 1-hop associative expansion
    expect(defaultPrompt).not.toContain("MAT-CONF0001"); // SUPERSEDED excluded by default
    expect(defaultPrompt).toContain("STORED");
    expect(defaultPrompt).toContain("INFERRED");
    expect(defaultPrompt).toContain("PROPOSED");

    // 2. Historical query: should include SUPERSEDED MAT-CONF0001 via Historical Recall
    const historicalPrompt = await chatPrompt(wsA, null, {
      prompt: "Trước đây ta từng dùng storage engine nào và tại sao đổi?",
    });
    expect(historicalPrompt).toContain("MAT-CONF0001");
    expect(historicalPrompt).toContain("SUPERSEDED");

    // 3. Skip injection when skipMemories is true (anonymous embeds)
    const skippedPrompt = await chatPrompt(wsA, null, {
      prompt: "What storage engine do we use?",
      skipMemories: true,
    });
    expect(skippedPrompt).not.toContain(cloudMat.publicId);
  });

  it("supports manual Correction (with Revision), Evolution (with SUPERSEDES), Archive/Restore, Permanent Delete, and RBAC", async () => {
    const mat = await mockTestPrisma.knowledge_materials.create({
      data: {
        publicId: "MAT-LIFE0001",
        workspaceId: wsA.id,
        title: "Concurrency Limit",
        content: "Supports 500 concurrent users.",
        normalizedContent: "concurrency limit supports 500 concurrent users",
        kind: "fact",
        status: "CONFIRMED",
      },
    });

    // Multi-user RBAC blocks default user from editing CONFIRMED Material
    mockIsMultiUser = true;
    mockCurrentUser = { id: 42, role: "default" };
    const blocked = await request(
      app,
      "PATCH",
      `/workspaces/${wsA.slug}/knowledge/materials/${mat.publicId}`,
      { mode: "correction", content: "Supports 5000 concurrent users." }
    );
    expect(blocked.status).toBe(403);

    // Admin performs Correction (in-place + Revision)
    mockCurrentUser = { id: 1, role: "admin" };
    const corrRes = await request(
      app,
      "PATCH",
      `/workspaces/${wsA.slug}/knowledge/materials/${mat.publicId}`,
      {
        mode: "correction",
        content: "Supports 5000 concurrent users.",
        reason: "Fixed typo 500 -> 5000",
      }
    );
    expect(corrRes.status).toBe(200);
    expect(corrRes.body.material.publicId).toBe("MAT-LIFE0001");
    expect(corrRes.body.material.content).toBe("Supports 5000 concurrent users.");

    const detailRes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/materials/${mat.publicId}`
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.material.revisions).toHaveLength(1);
    expect(detailRes.body.material.revisions[0].previousContent).toBe(
      "Supports 500 concurrent users."
    );

    // Admin performs Evolution (new Material + SUPERSEDES)
    const evoRes = await request(
      app,
      "PATCH",
      `/workspaces/${wsA.slug}/knowledge/materials/${mat.publicId}`,
      {
        mode: "evolution",
        title: "Concurrency Limit v2",
        content: "Clustered architecture now supports 50,000 concurrent users.",
        reason: "Migrated to horizontal cluster",
      }
    );
    expect(evoRes.status).toBe(200);
    const successorPublicId = evoRes.body.material.publicId;
    expect(successorPublicId).not.toBe("MAT-LIFE0001");

    const oldAfterEvo = await mockTestPrisma.knowledge_materials.findUnique({
      where: { publicId: "MAT-LIFE0001" },
    });
    expect(oldAfterEvo.status).toBe("SUPERSEDED");

    // Archive & Restore & Permanent Delete
    const archRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/materials/${successorPublicId}/archive`
    );
    expect(archRes.status).toBe(200);
    expect(archRes.body.material.archivedAt).not.toBeNull();

    const restoreRes = await request(
      app,
      "POST",
      `/workspaces/${wsA.slug}/knowledge/materials/${successorPublicId}/restore`
    );
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.material.archivedAt).toBeNull();

    const delRes = await request(
      app,
      "DELETE",
      `/workspaces/${wsA.slug}/knowledge/materials/${successorPublicId}/permanent`
    );
    expect(delRes.status).toBe(200);
    const gone = await mockTestPrisma.knowledge_materials.findUnique({
      where: { publicId: successorPublicId },
    });
    expect(gone).toBeNull();
  });

  it("upgrades @agent rag-memory plugin to search Knowledge Memory and store via agent_propose instead of dumping agent-memory.txt", async () => {
    const { memory } = require("../../utils/agents/aibitat/plugins/memory");
    let registeredFn = null;
    const fakeAibitat = {
      handlerProps: {
        invocation: { workspace: wsA },
        log: jest.fn(),
      },
      introspect: jest.fn(),
      addCitation: jest.fn(),
      function: (def) => {
        registeredFn = def;
      },
    };
    memory.plugin().setup(fakeAibitat);
    expect(registeredFn).toBeDefined();

    // Store via @agent must create a Raw Input (triggerType: agent_propose), NOT write to wsA.slug RAG namespace
    const storeMsg = await registeredFn.handler({
      action: "store",
      content: "Agent observed that Redis cache TTL should be 300s.",
    });
    expect(storeMsg).toMatch(/Knowledge Memory/i);
    expect(vectorStore.has(wsA.slug)).toBe(false);

    const rawInputs = await mockTestPrisma.knowledge_raw_inputs.findMany({
      where: { workspaceId: wsA.id, triggerType: "agent_propose" },
    });
    expect(rawInputs.length).toBeGreaterThanOrEqual(1);

    // Search via @agent should return Knowledge Memory Materials
    const searchMsg = await registeredFn.handler({
      action: "search",
      content: "What storage engine do we use?",
    });
    expect(searchMsg).toContain("Cloud Storage Engine");
  });

  it("returns Workspace Knowledge Graph, updates Workspace settings, and round-trips JSON Export/Import with FTS5 + vector rebuild", async () => {
    // 1. Graph API
    const graphRes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/graph`
    );
    expect(graphRes.status).toBe(200);
    expect(Array.isArray(graphRes.body.nodes)).toBe(true);
    expect(Array.isArray(graphRes.body.edges)).toBe(true);
    expect(graphRes.body.nodes.length).toBeGreaterThan(0);
    expect(
      graphRes.body.edges.some((e) => e.type === "SUPERSEDES")
    ).toBe(true);

    // 2. Settings API
    const patchSettings = await request(
      app,
      "PATCH",
      `/workspaces/${wsA.slug}/knowledge/settings`,
      {
        knowledgeMemoryEnabled: true,
        knowledgeAllowMemberReview: true,
        knowledgeAnalysisProvider: "agentcli",
        knowledgeAnalysisModel: "gemini-2.5-pro",
      }
    );
    expect(patchSettings.status).toBe(200);
    expect(patchSettings.body.settings.knowledgeAllowMemberReview).toBe(true);
    expect(patchSettings.body.settings.knowledgeAnalysisModel).toBe(
      "gemini-2.5-pro"
    );

    // 3. Export from wsA and Import into wsB (which was empty)
    const exportRes = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/export`
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.version).toBe(1);
    expect(exportRes.body.materials.length).toBeGreaterThan(0);
    expect(Array.isArray(exportRes.body.materialSources)).toBe(true);
    expect(exportRes.body.rawInputs.length).toBeGreaterThan(0);

    // RBAC: member in multi-user mode cannot export or import
    mockIsMultiUser = true;
    mockCurrentUser = { id: 99, role: "default" };
    const memberExport = await request(
      app,
      "GET",
      `/workspaces/${wsA.slug}/knowledge/export`
    );
    expect(memberExport.status).toBe(403);
    const memberImport = await request(
      app,
      "POST",
      `/workspaces/${wsB.slug}/knowledge/import`,
      exportRes.body
    );
    expect(memberImport.status).toBe(403);
    mockIsMultiUser = false;
    mockCurrentUser = null;

    const importRes = await request(
      app,
      "POST",
      `/workspaces/${wsB.slug}/knowledge/import`,
      exportRes.body
    );
    expect(importRes.status).toBe(200);
    expect(importRes.body.importedMaterials).toBe(
      exportRes.body.materials.length
    );
    expect(importRes.body.importedRawInputs).toBe(
      exportRes.body.rawInputs.length
    );
    expect(importRes.body.importedRevisions).toBe(
      exportRes.body.revisions.length
    );

    // Verify FTS5 & isolated vector index were rebuilt for wsB
    const searchB = await request(
      app,
      "GET",
      `/workspaces/${wsB.slug}/knowledge/materials?q=MongoDB`
    );
    expect(searchB.status).toBe(200);
    expect(searchB.body.materials.length).toBeGreaterThan(0);
    expect(vectorStore.has(`km_ws_${wsB.id}`)).toBe(true);
  });
});
