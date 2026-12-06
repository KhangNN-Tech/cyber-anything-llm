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
jest.mock("../../utils/http", () => ({
  reqBody: (req) => req.body || {},
  userFromSession: async () => null,
  multiUserMode: () => false,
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
const { VALID_COMMANDS, grepCommand } = require("../../utils/chats");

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
});
