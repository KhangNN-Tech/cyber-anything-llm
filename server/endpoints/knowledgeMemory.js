const prisma = require("../utils/prisma");
const { reqBody, userFromSession, multiUserMode } = require("../utils/http");
const { validatedRequest } = require("../utils/middleware/validatedRequest");
const {
  flexUserRoleValid,
  ROLES,
} = require("../utils/middleware/multiUserProtected");
const { validWorkspaceSlug } = require("../utils/middleware/validWorkspace");
const {
  submitRawInput,
  retryIngestionRun,
} = require("../utils/knowledgeMemory/ingestionPipeline");
const { searchMaterialsFts } = require("../utils/knowledgeMemory/ftsIndex");
const {
  canReviewWorkspaceKnowledge,
  resolvePendingAction,
} = require("../utils/knowledgeMemory/reviewResolver");

function serializeRun(run) {
  if (!run) return null;
  let resultSummary = null;
  if (run.resultSummaryJson) {
    try {
      resultSummary = JSON.parse(run.resultSummaryJson);
    } catch {
      resultSummary = null;
    }
  }
  return {
    id: run.id,
    workspaceId: run.workspaceId,
    rawInputId: run.rawInputId,
    status: run.status,
    provider: run.provider,
    model: run.model,
    resultSummary,
    errorMessage: run.errorMessage,
    attempts: run.attempts,
    createdAt: run.createdAt,
    completedAt: run.completedAt,
  };
}

function knowledgeMemoryEndpoints(app) {
  if (!app) return;

  app.post(
    "/workspaces/:slug/knowledge/learn",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const {
          content = "",
          triggerType = "composer_toggle",
          sourceChatId = null,
        } = reqBody(request);

        if (!String(content || "").trim()) {
          return response
            .status(400)
            .json({ error: "Learning content must not be empty." });
        }

        const { rawInput, run } = await submitRawInput({
          workspace,
          user,
          content,
          triggerType,
          sourceChatId,
        });

        return response.status(202).json({
          rawInput,
          run: serializeRun(run),
        });
      } catch (error) {
        console.error("[KnowledgeMemory] learn error:", error);
        return response
          .status(500)
          .json({ error: error.message || "Failed to submit learning input." });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/runs/:runId",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const runId = Number(request.params.runId);
        if (!Number.isInteger(runId)) {
          return response.status(400).json({ error: "Invalid runId." });
        }

        const run = await prisma.knowledge_ingestion_runs.findFirst({
          where: { id: runId, workspaceId: workspace.id },
        });
        if (!run) {
          return response.status(404).json({ error: "Ingestion run not found." });
        }

        return response.status(200).json({ run: serializeRun(run) });
      } catch (error) {
        console.error("[KnowledgeMemory] get run error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    "/workspaces/:slug/knowledge/runs/:runId/retry",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const runId = Number(request.params.runId);
        if (!Number.isInteger(runId)) {
          return response.status(400).json({ error: "Invalid runId." });
        }

        const run = await retryIngestionRun(workspace.id, runId);
        if (!run) {
          return response.status(404).json({ error: "Ingestion run not found." });
        }

        return response.status(202).json({ run: serializeRun(run) });
      } catch (error) {
        console.error("[KnowledgeMemory] retry run error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/materials",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const query = String(request.query?.q || "").trim();
        const includeArchived = request.query?.archived === "true";

        const where = {
          workspaceId: workspace.id,
          ...(includeArchived ? {} : { archivedAt: null }),
        };

        if (query) {
          const matchingPublicIds = await searchMaterialsFts(
            workspace.id,
            query,
            50
          );
          if (matchingPublicIds.length === 0) {
            return response.status(200).json({ materials: [] });
          }
          where.publicId = { in: matchingPublicIds };
        }

        const materials = await prisma.knowledge_materials.findMany({
          where,
          orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
          take: 100,
        });

        return response.status(200).json({ materials });
      } catch (error) {
        console.error("[KnowledgeMemory] list materials error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/review-queue",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const status = String(request.query?.status || "pending");
        const actions = await prisma.knowledge_pending_actions.findMany({
          where: { workspaceId: workspace.id, status },
          include: { targetMaterial: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        });

        const pendingCount =
          status === "pending"
            ? actions.length
            : await prisma.knowledge_pending_actions.count({
                where: { workspaceId: workspace.id, status: "pending" },
              });

        const formatted = actions.map((a) => {
          let payload = {};
          try {
            payload = JSON.parse(a.payloadJson || "{}");
          } catch {
            payload = {};
          }
          return { ...a, payload };
        });

        return response
          .status(200)
          .json({ actions: formatted, pendingCount });
      } catch (error) {
        console.error("[KnowledgeMemory] review-queue error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    "/workspaces/:slug/knowledge/review-queue/:actionId/resolve",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const isMultiUser = multiUserMode(response);

        if (!canReviewWorkspaceKnowledge(workspace, user, isMultiUser)) {
          return response.status(403).json({
            error:
              "Only Workspace admins or managers can resolve Review Queue items.",
          });
        }

        const actionId = Number(request.params.actionId);
        if (!Number.isInteger(actionId)) {
          return response.status(400).json({ error: "Invalid actionId." });
        }

        const {
          decision = "",
          note = null,
          saveAsRejectedMaterial = false,
        } = reqBody(request);

        const result = await resolvePendingAction({
          workspace,
          actionId,
          decision,
          note,
          saveAsRejectedMaterial,
          user,
        });

        if (result.error) {
          return response
            .status(result.statusCode || 400)
            .json({ error: result.error });
        }

        return response.status(200).json(result);
      } catch (error) {
        console.error("[KnowledgeMemory] resolve error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );
}

module.exports = { knowledgeMemoryEndpoints };
