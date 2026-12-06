const prisma = require("../prisma");
const {
  normalizeVietnamese,
  generateMaterialPublicId,
} = require("./textNormalize");
const { upsertMaterialFts } = require("./ftsIndex");
const { upsertMaterialVector, deleteMaterialVector } = require("./vectorIndex");

function canReviewWorkspaceKnowledge(workspace, user, isMultiUser) {
  if (!isMultiUser) return true;
  if (!user) return false;
  if (user.role === "admin" || user.role === "manager") return true;
  return Boolean(workspace?.knowledgeAllowMemberReview);
}

async function resolvePendingAction({
  workspace,
  actionId,
  decision,
  note = null,
  saveAsRejectedMaterial = false,
  user = null,
}) {
  const action = await prisma.knowledge_pending_actions.findFirst({
    where: { id: actionId, workspaceId: workspace.id, status: "pending" },
    include: { targetMaterial: true },
  });
  if (!action) {
    return { error: "Pending action not found or already resolved.", statusCode: 404 };
  }

  let payload = {};
  try {
    payload = JSON.parse(action.payloadJson || "{}");
  } catch {
    payload = {};
  }

  const title = String(payload.title || "Untitled Material").trim().slice(0, 120);
  const content = String(payload.content || "").trim();
  const kind = payload.kind || "fact";

  if (decision === "accept_evolution") {
    const publicId = generateMaterialPublicId();
    const normalizedContent = normalizeVietnamese(`${title} ${content}`);

    const { createdMaterial, updatedAction } = await prisma.$transaction(
      async (tx) => {
        const newMat = await tx.knowledge_materials.create({
          data: {
            publicId,
            workspaceId: workspace.id,
            title,
            content,
            normalizedContent,
            kind,
            status: "CONFIRMED",
            createdByUserId: user?.id ?? null,
            confirmedByUserId: user?.id ?? null,
            ...(action.rawInputId
              ? { sourceLinks: { create: { rawInputId: action.rawInputId } } }
              : {}),
          },
        });

        if (action.targetMaterialId) {
          await tx.knowledge_materials.update({
            where: { id: action.targetMaterialId },
            data: { status: "SUPERSEDED" },
          });

          await tx.knowledge_relationships.upsert({
            where: {
              fromMaterialId_toMaterialId_type: {
                fromMaterialId: newMat.id,
                toMaterialId: action.targetMaterialId,
                type: "SUPERSEDES",
              },
            },
            create: {
              workspaceId: workspace.id,
              fromMaterialId: newMat.id,
              toMaterialId: action.targetMaterialId,
              type: "SUPERSEDES",
              origin: "human_confirmed",
              note,
            },
            update: {
              origin: "human_confirmed",
              note,
            },
          });
        }

        const resolved = await tx.knowledge_pending_actions.update({
          where: { id: action.id },
          data: {
            status: "approved",
            resolvedByUserId: user?.id ?? null,
            resolutionNote: note,
            resolvedAt: new Date(),
          },
        });

        return { createdMaterial: newMat, updatedAction: resolved };
      }
    );

    await upsertMaterialFts(createdMaterial);
    await upsertMaterialVector(createdMaterial);
    if (action.targetMaterial?.publicId) {
      await deleteMaterialVector(workspace.id, action.targetMaterial.publicId);
    }

    return { action: updatedAction, material: createdMaterial };
  }

  if (decision === "keep_both") {
    const publicId = generateMaterialPublicId();
    const normalizedContent = normalizeVietnamese(`${title} ${content}`);

    const { createdMaterial, updatedAction } = await prisma.$transaction(
      async (tx) => {
        const newMat = await tx.knowledge_materials.create({
          data: {
            publicId,
            workspaceId: workspace.id,
            title,
            content,
            normalizedContent,
            kind,
            status: "CONFIRMED",
            createdByUserId: user?.id ?? null,
            confirmedByUserId: user?.id ?? null,
            ...(action.rawInputId
              ? { sourceLinks: { create: { rawInputId: action.rawInputId } } }
              : {}),
          },
        });

        if (action.targetMaterialId) {
          await tx.knowledge_relationships.upsert({
            where: {
              fromMaterialId_toMaterialId_type: {
                fromMaterialId: newMat.id,
                toMaterialId: action.targetMaterialId,
                type: "RELATED_TO",
              },
            },
            create: {
              workspaceId: workspace.id,
              fromMaterialId: newMat.id,
              toMaterialId: action.targetMaterialId,
              type: "RELATED_TO",
              origin: "human_confirmed",
              note,
            },
            update: {
              origin: "human_confirmed",
              note,
            },
          });
        }

        const resolved = await tx.knowledge_pending_actions.update({
          where: { id: action.id },
          data: {
            status: "keep_both",
            resolvedByUserId: user?.id ?? null,
            resolutionNote: note,
            resolvedAt: new Date(),
          },
        });

        return { createdMaterial: newMat, updatedAction: resolved };
      }
    );

    await upsertMaterialFts(createdMaterial);
    await upsertMaterialVector(createdMaterial);
    return { action: updatedAction, material: createdMaterial };
  }

  if (decision === "reject") {
    const { rejectedMaterial, updatedAction } = await prisma.$transaction(
      async (tx) => {
        let rejMat = null;
        if (saveAsRejectedMaterial && content) {
          rejMat = await tx.knowledge_materials.create({
            data: {
              publicId: generateMaterialPublicId(),
              workspaceId: workspace.id,
              title,
              content,
              normalizedContent: normalizeVietnamese(`${title} ${content}`),
              kind,
              status: "REJECTED",
              createdByUserId: user?.id ?? null,
              ...(action.rawInputId
                ? { sourceLinks: { create: { rawInputId: action.rawInputId } } }
                : {}),
            },
          });
        }

        const resolved = await tx.knowledge_pending_actions.update({
          where: { id: action.id },
          data: {
            status: "rejected",
            resolvedByUserId: user?.id ?? null,
            resolutionNote: note,
            resolvedAt: new Date(),
          },
        });

        return { rejectedMaterial: rejMat, updatedAction: resolved };
      }
    );

    if (rejectedMaterial) {
      await upsertMaterialFts(rejectedMaterial);
    }

    return { action: updatedAction, material: rejectedMaterial };
  }

  return {
    error: "Invalid decision. Must be accept_evolution, keep_both, or reject.",
    statusCode: 400,
  };
}

module.exports = {
  canReviewWorkspaceKnowledge,
  resolvePendingAction,
};
