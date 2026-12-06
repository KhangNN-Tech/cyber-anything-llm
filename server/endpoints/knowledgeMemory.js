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
const {
  searchMaterialsFts,
  upsertMaterialFts,
  deleteMaterialFts,
} = require("../utils/knowledgeMemory/ftsIndex");
const {
  upsertMaterialVector,
  deleteMaterialVector,
} = require("../utils/knowledgeMemory/vectorIndex");
const {
  normalizeVietnamese,
  generateMaterialPublicId,
} = require("../utils/knowledgeMemory/textNormalize");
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

  app.get(
    "/workspaces/:slug/knowledge/materials/:publicId",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const material = await prisma.knowledge_materials.findFirst({
          where: {
            workspaceId: workspace.id,
            publicId: request.params.publicId,
          },
          include: {
            sourceLinks: { include: { rawInput: true } },
            revisions: { orderBy: { createdAt: "desc" } },
            outgoingRelationships: { include: { toMaterial: true } },
            incomingRelationships: { include: { fromMaterial: true } },
          },
        });
        if (!material) {
          return response.status(404).json({ error: "Material not found." });
        }
        return response.status(200).json({ material });
      } catch (error) {
        console.error("[KnowledgeMemory] get material error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.patch(
    "/workspaces/:slug/knowledge/materials/:publicId",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const isMultiUser = multiUserMode(response);

        const existing = await prisma.knowledge_materials.findFirst({
          where: {
            workspaceId: workspace.id,
            publicId: request.params.publicId,
          },
        });
        if (!existing) {
          return response.status(404).json({ error: "Material not found." });
        }

        const {
          mode = "correction",
          title,
          content,
          kind,
          status,
          pinned,
          reason = null,
        } = reqBody(request);

        if (
          (existing.status === "CONFIRMED" || status === "CONFIRMED") &&
          !canReviewWorkspaceKnowledge(workspace, user, isMultiUser)
        ) {
          return response.status(403).json({
            error: "Only Workspace admins or managers can modify CONFIRMED Materials.",
          });
        }

        const nextTitle =
          typeof title === "string" && title.trim()
            ? title.trim().slice(0, 120)
            : existing.title;
        const nextContent =
          typeof content === "string" && content.trim()
            ? content.trim()
            : existing.content;
        const nextKind = kind || existing.kind;
        const nextStatus = status !== undefined ? status : existing.status;

        if (mode === "evolution") {
          const successor = await prisma.$transaction(async (tx) => {
            const created = await tx.knowledge_materials.create({
              data: {
                publicId: generateMaterialPublicId(),
                workspaceId: workspace.id,
                title: nextTitle,
                content: nextContent,
                normalizedContent: normalizeVietnamese(
                  `${nextTitle} ${nextContent}`
                ),
                kind: nextKind,
                status: nextStatus || "CONFIRMED",
                pinned: typeof pinned === "boolean" ? pinned : existing.pinned,
                createdByUserId: user?.id ?? null,
                confirmedByUserId:
                  (nextStatus || "CONFIRMED") === "CONFIRMED"
                    ? (user?.id ?? null)
                    : null,
              },
            });

            await tx.knowledge_materials.update({
              where: { id: existing.id },
              data: { status: "SUPERSEDED" },
            });

            await tx.knowledge_relationships.create({
              data: {
                workspaceId: workspace.id,
                fromMaterialId: created.id,
                toMaterialId: existing.id,
                type: "SUPERSEDES",
                origin: "human_confirmed",
                note: reason,
              },
            });

            return created;
          });

          await upsertMaterialFts(successor);
          await upsertMaterialVector(successor);
          await deleteMaterialVector(workspace.id, existing.publicId);

          return response.status(200).json({ material: successor, mode: "evolution" });
        }

        // Default: Correction (in-place update + immutable Revision snapshot)
        const updated = await prisma.$transaction(async (tx) => {
          await tx.knowledge_revisions.create({
            data: {
              materialId: existing.id,
              previousTitle: existing.title,
              previousContent: existing.content,
              previousStatus: existing.status,
              changeType: "correction",
              reason,
              changedByUserId: user?.id ?? null,
            },
          });

          return tx.knowledge_materials.update({
            where: { id: existing.id },
            data: {
              title: nextTitle,
              content: nextContent,
              normalizedContent: normalizeVietnamese(
                `${nextTitle} ${nextContent}`
              ),
              kind: nextKind,
              status: nextStatus,
              pinned: typeof pinned === "boolean" ? pinned : existing.pinned,
            },
          });
        });

        await upsertMaterialFts(updated);
        if (
          !updated.archivedAt &&
          updated.status !== "SUPERSEDED" &&
          updated.status !== "REJECTED"
        ) {
          await upsertMaterialVector(updated);
        } else {
          await deleteMaterialVector(workspace.id, updated.publicId);
        }

        return response.status(200).json({ material: updated, mode: "correction" });
      } catch (error) {
        console.error("[KnowledgeMemory] patch material error:", error);
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    "/workspaces/:slug/knowledge/materials/:publicId/archive",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const isMultiUser = multiUserMode(response);

        const existing = await prisma.knowledge_materials.findFirst({
          where: { workspaceId: workspace.id, publicId: request.params.publicId },
        });
        if (!existing) {
          return response.status(404).json({ error: "Material not found." });
        }
        if (
          existing.status === "CONFIRMED" &&
          !canReviewWorkspaceKnowledge(workspace, user, isMultiUser)
        ) {
          return response.status(403).json({
            error: "Only Workspace admins or managers can archive CONFIRMED Materials.",
          });
        }

        const material = await prisma.knowledge_materials.update({
          where: { id: existing.id },
          data: { archivedAt: new Date() },
        });
        await deleteMaterialVector(workspace.id, material.publicId);
        return response.status(200).json({ material });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    "/workspaces/:slug/knowledge/materials/:publicId/restore",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const existing = await prisma.knowledge_materials.findFirst({
          where: { workspaceId: workspace.id, publicId: request.params.publicId },
        });
        if (!existing) {
          return response.status(404).json({ error: "Material not found." });
        }

        const material = await prisma.knowledge_materials.update({
          where: { id: existing.id },
          data: { archivedAt: null },
        });
        await upsertMaterialFts(material);
        if (material.status !== "SUPERSEDED" && material.status !== "REJECTED") {
          await upsertMaterialVector(material);
        }
        return response.status(200).json({ material });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.delete(
    "/workspaces/:slug/knowledge/materials/:publicId/permanent",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const isMultiUser = multiUserMode(response);

        const existing = await prisma.knowledge_materials.findFirst({
          where: { workspaceId: workspace.id, publicId: request.params.publicId },
        });
        if (!existing) {
          return response.status(404).json({ error: "Material not found." });
        }
        if (
          existing.status === "CONFIRMED" &&
          !canReviewWorkspaceKnowledge(workspace, user, isMultiUser)
        ) {
          return response.status(403).json({
            error: "Only Workspace admins or managers can permanently delete CONFIRMED Materials.",
          });
        }

        await prisma.knowledge_materials.delete({ where: { id: existing.id } });
        await deleteMaterialFts(existing.publicId);
        await deleteMaterialVector(workspace.id, existing.publicId);
        return response.status(200).json({ deleted: true, publicId: existing.publicId });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/graph",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (_request, response) => {
      try {
        const workspace = response.locals.workspace;
        const [materials, relationships] = await Promise.all([
          prisma.knowledge_materials.findMany({
            where: { workspaceId: workspace.id, archivedAt: null },
            orderBy: { createdAt: "asc" },
          }),
          prisma.knowledge_relationships.findMany({
            where: { workspaceId: workspace.id },
            include: {
              fromMaterial: { select: { publicId: true } },
              toMaterial: { select: { publicId: true } },
            },
          }),
        ]);

        const nodes = materials.map((m) => ({
          id: m.publicId,
          publicId: m.publicId,
          title: m.title,
          content: m.content,
          kind: m.kind,
          status: m.status,
          pinned: m.pinned,
          salience: m.salience,
          createdAt: m.createdAt,
        }));

        const edges = relationships
          .filter((r) => r.fromMaterial?.publicId && r.toMaterial?.publicId)
          .map((r) => ({
            id: r.id,
            fromPublicId: r.fromMaterial.publicId,
            toPublicId: r.toMaterial.publicId,
            type: r.type,
            origin: r.origin,
            note: r.note,
            createdAt: r.createdAt,
          }));

        return response.status(200).json({ nodes, edges });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/settings",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (_request, response) => {
      const ws = response.locals.workspace;
      return response.status(200).json({
        settings: {
          knowledgeMemoryEnabled: ws.knowledgeMemoryEnabled ?? true,
          knowledgeAnalysisProvider: ws.knowledgeAnalysisProvider ?? null,
          knowledgeAnalysisModel: ws.knowledgeAnalysisModel ?? null,
          knowledgeAllowMemberReview: ws.knowledgeAllowMemberReview ?? false,
        },
      });
    }
  );

  app.patch(
    "/workspaces/:slug/knowledge/settings",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const user = await userFromSession(request, response);
        const workspace = response.locals.workspace;
        const isMultiUser = multiUserMode(response);
        if (isMultiUser && user?.role !== "admin" && user?.role !== "manager") {
          return response.status(403).json({
            error: "Only Workspace admins or managers can update Knowledge Memory settings.",
          });
        }

        const {
          knowledgeMemoryEnabled,
          knowledgeAnalysisProvider,
          knowledgeAnalysisModel,
          knowledgeAllowMemberReview,
        } = reqBody(request);

        const data = {};
        if (typeof knowledgeMemoryEnabled === "boolean")
          data.knowledgeMemoryEnabled = knowledgeMemoryEnabled;
        if (knowledgeAnalysisProvider !== undefined)
          data.knowledgeAnalysisProvider = knowledgeAnalysisProvider || null;
        if (knowledgeAnalysisModel !== undefined)
          data.knowledgeAnalysisModel = knowledgeAnalysisModel || null;
        if (typeof knowledgeAllowMemberReview === "boolean")
          data.knowledgeAllowMemberReview = knowledgeAllowMemberReview;

        const updated = await prisma.workspaces.update({
          where: { id: workspace.id },
          data,
        });

        return response.status(200).json({
          settings: {
            knowledgeMemoryEnabled: updated.knowledgeMemoryEnabled ?? true,
            knowledgeAnalysisProvider: updated.knowledgeAnalysisProvider ?? null,
            knowledgeAnalysisModel: updated.knowledgeAnalysisModel ?? null,
            knowledgeAllowMemberReview: updated.knowledgeAllowMemberReview ?? false,
          },
        });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.get(
    "/workspaces/:slug/knowledge/export",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (_request, response) => {
      try {
        const workspace = response.locals.workspace;
        const [rawInputs, materials, relationships, revisions, pendingActions] =
          await Promise.all([
            prisma.knowledge_raw_inputs.findMany({
              where: { workspaceId: workspace.id },
              orderBy: { createdAt: "asc" },
            }),
            prisma.knowledge_materials.findMany({
              where: { workspaceId: workspace.id },
              orderBy: { createdAt: "asc" },
            }),
            prisma.knowledge_relationships.findMany({
              where: { workspaceId: workspace.id },
              include: {
                fromMaterial: { select: { publicId: true } },
                toMaterial: { select: { publicId: true } },
              },
            }),
            prisma.knowledge_revisions.findMany({
              where: { material: { workspaceId: workspace.id } },
              include: { material: { select: { publicId: true } } },
            }),
            prisma.knowledge_pending_actions.findMany({
              where: { workspaceId: workspace.id },
              orderBy: { createdAt: "asc" },
            }),
          ]);

        return response.status(200).json({
          version: 1,
          exportedAt: new Date().toISOString(),
          workspaceSlug: workspace.slug,
          settings: {
            knowledgeMemoryEnabled: workspace.knowledgeMemoryEnabled ?? true,
            knowledgeAnalysisProvider: workspace.knowledgeAnalysisProvider ?? null,
            knowledgeAnalysisModel: workspace.knowledgeAnalysisModel ?? null,
            knowledgeAllowMemberReview:
              workspace.knowledgeAllowMemberReview ?? false,
          },
          rawInputs,
          materials,
          relationships: relationships.map((r) => ({
            fromPublicId: r.fromMaterial?.publicId,
            toPublicId: r.toMaterial?.publicId,
            type: r.type,
            origin: r.origin,
            note: r.note,
          })),
          revisions: revisions.map((rev) => ({
            materialPublicId: rev.material?.publicId,
            previousTitle: rev.previousTitle,
            previousContent: rev.previousContent,
            previousStatus: rev.previousStatus,
            changeType: rev.changeType,
            reason: rev.reason,
          })),
          pendingActions,
        });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    "/workspaces/:slug/knowledge/import",
    [validatedRequest, flexUserRoleValid([ROLES.all]), validWorkspaceSlug],
    async (request, response) => {
      try {
        const workspace = response.locals.workspace;
        const bundle = reqBody(request);
        const incomingMaterials = Array.isArray(bundle?.materials)
          ? bundle.materials
          : [];
        const incomingRelationships = Array.isArray(bundle?.relationships)
          ? bundle.relationships
          : [];

        const oldPublicIdToNewMat = new Map();
        const createdMaterials = [];

        for (const m of incomingMaterials) {
          if (!m?.title || !m?.content) continue;
          let targetPublicId = m.publicId || generateMaterialPublicId();
          const conflict = await prisma.knowledge_materials.findUnique({
            where: { publicId: targetPublicId },
          });
          if (conflict) {
            targetPublicId = generateMaterialPublicId();
          }

          const created = await prisma.knowledge_materials.create({
            data: {
              publicId: targetPublicId,
              workspaceId: workspace.id,
              title: String(m.title).slice(0, 120),
              content: String(m.content),
              normalizedContent: normalizeVietnamese(
                `${m.title} ${m.content}`
              ),
              kind: m.kind || "fact",
              status: m.status ?? "PROPOSED",
              pinned: Boolean(m.pinned),
              salience: Number.isFinite(m.salience) ? m.salience : 1.0,
              reinforcementCount: Number.isInteger(m.reinforcementCount)
                ? m.reinforcementCount
                : 1,
              archivedAt: m.archivedAt ? new Date(m.archivedAt) : null,
            },
          });

          if (m.publicId) oldPublicIdToNewMat.set(m.publicId, created);
          createdMaterials.push(created);

          await upsertMaterialFts(created);
          if (
            !created.archivedAt &&
            created.status !== "SUPERSEDED" &&
            created.status !== "REJECTED"
          ) {
            await upsertMaterialVector(created);
          }
        }

        let importedRelationships = 0;
        for (const rel of incomingRelationships) {
          const fromMat = oldPublicIdToNewMat.get(rel.fromPublicId);
          const toMat = oldPublicIdToNewMat.get(rel.toPublicId);
          if (!fromMat || !toMat) continue;
          await prisma.knowledge_relationships.upsert({
            where: {
              fromMaterialId_toMaterialId_type: {
                fromMaterialId: fromMat.id,
                toMaterialId: toMat.id,
                type: rel.type || "RELATED_TO",
              },
            },
            create: {
              workspaceId: workspace.id,
              fromMaterialId: fromMat.id,
              toMaterialId: toMat.id,
              type: rel.type || "RELATED_TO",
              origin: rel.origin || "human_confirmed",
              note: rel.note || null,
            },
            update: {},
          });
          importedRelationships++;
        }

        return response.status(200).json({
          importedMaterials: createdMaterials.length,
          importedRelationships,
        });
      } catch (error) {
        return response.status(500).json({ error: error.message });
      }
    }
  );
}

module.exports = { knowledgeMemoryEndpoints };
