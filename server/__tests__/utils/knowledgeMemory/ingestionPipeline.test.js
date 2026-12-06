/* eslint-env jest */

const mockPrisma = {
  knowledge_ingestion_runs: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  knowledge_raw_inputs: {
    create: jest.fn(),
    findMany: jest.fn(),
  },
  knowledge_materials: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  knowledge_material_sources: {
    upsert: jest.fn(),
  },
  knowledge_relationships: {
    upsert: jest.fn(),
  },
  knowledge_pending_actions: {
    create: jest.fn(),
  },
  $transaction: jest.fn(),
};

jest.mock("../../../utils/prisma", () => mockPrisma);
jest.mock("../../../utils/helpers", () => ({
  resolveProviderConnector: jest.fn(),
  getVectorDbClass: jest.fn(() => ({})),
}));
jest.mock("../../../utils/knowledgeMemory/ftsIndex", () => ({
  upsertMaterialFts: jest.fn(),
  searchMaterialsFts: jest.fn(async () => []),
}));
jest.mock("../../../utils/knowledgeMemory/vectorIndex", () => ({
  upsertMaterialVector: jest.fn(),
  knowledgeVectorNamespace: jest.fn((id) => `km_ws_${id}`),
}));

const {
  submitRawInput,
  retryIngestionRun,
  processIngestionRun,
} = require("../../../utils/knowledgeMemory/ingestionPipeline");

describe("Knowledge Memory ingestionPipeline resilience", () => {
  let unhandledErrors = [];
  const onUnhandled = (err) => unhandledErrors.push(err);

  beforeEach(() => {
    jest.clearAllMocks();
    unhandledErrors = [];
    process.on("unhandledRejection", onUnhandled);
  });

  afterEach(() => {
    process.off("unhandledRejection", onUnhandled);
  });

  it("does not crash with unhandledRejection when SQLite times out in processIngestionRun", async () => {
    const timeoutErr = new Error(
      "ConnectorError(ConnectionError(Timed out during query execution.))"
    );

    mockPrisma.$transaction.mockImplementation(async (fn) => {
      const tx = {
        knowledge_raw_inputs: {
          create: jest.fn().mockResolvedValue({
            id: 10,
            workspaceId: 1,
            content: "test knowledge",
            contentHash: "hash",
          }),
        },
        knowledge_ingestion_runs: {
          create: jest.fn().mockResolvedValue({
            id: 10,
            workspaceId: 1,
            rawInputId: 10,
            status: "queued",
          }),
        },
      };
      return fn(tx);
    });

    mockPrisma.knowledge_ingestion_runs.findUnique.mockResolvedValue({
      id: 10,
      workspaceId: 1,
      rawInputId: 10,
      rawInput: { id: 10, content: "test knowledge", contentHash: "hash" },
      workspace: { id: 1, slug: "ws" },
    });
    mockPrisma.knowledge_ingestion_runs.update.mockRejectedValue(timeoutErr);

    const { run } = await submitRawInput({
      workspace: { id: 101 },
      content: "test knowledge",
    });
    expect(run.id).toBe(10);

    await new Promise((r) => setTimeout(r, 1100));
    expect(unhandledErrors).toEqual([]);
  });

  it("retries transient SQLite lock/timeout errors when transitioning run to running", async () => {
    const busyErr = new Error("Timed out during query execution.");
    mockPrisma.knowledge_ingestion_runs.findUnique.mockResolvedValue({
      id: 20,
      workspaceId: 202,
      rawInputId: 20,
      rawInput: { id: 20, content: "fact", contentHash: "h1" },
      workspace: { id: 202, slug: "ws2" },
    });
    mockPrisma.knowledge_ingestion_runs.update
      .mockRejectedValueOnce(busyErr)
      .mockResolvedValueOnce({ id: 20, status: "running" })
      .mockResolvedValueOnce({ id: 20, status: "completed" });

    mockPrisma.knowledge_raw_inputs.findMany.mockResolvedValue([
      {
        id: 1,
        materialLinks: [
          {
            material: {
              id: 5,
              publicId: "MAT-12345678",
              title: "Fact",
              kind: "fact",
              status: "PROPOSED",
              salience: 1,
              archivedAt: null,
            },
          },
        ],
      },
    ]);
    mockPrisma.knowledge_materials.update.mockResolvedValue({
      id: 5,
      publicId: "MAT-12345678",
      title: "Fact",
      kind: "fact",
      status: "PROPOSED",
      salience: 1.1,
      reinforcementCount: 2,
    });
    mockPrisma.knowledge_material_sources.upsert.mockResolvedValue({});

    const result = await processIngestionRun(20);
    expect(result).toEqual({ id: 20, status: "completed" });
    expect(mockPrisma.knowledge_ingestion_runs.update).toHaveBeenCalledTimes(3);
  });

  it("does not emit unhandledRejection when retryIngestionRun encounters DB failure", async () => {
    mockPrisma.knowledge_ingestion_runs.findFirst.mockResolvedValue({
      id: 30,
      workspaceId: 3,
      status: "failed",
    });
    mockPrisma.knowledge_ingestion_runs.update.mockResolvedValue({
      id: 30,
      workspaceId: 3,
      status: "queued",
    });
    mockPrisma.knowledge_ingestion_runs.findUnique.mockRejectedValue(
      new Error("Timed out during query execution.")
    );

    const updated = await retryIngestionRun(3, 30);
    expect(updated.status).toBe("queued");

    await new Promise((r) => setTimeout(r, 800));
    expect(unhandledErrors).toEqual([]);
  });
});
