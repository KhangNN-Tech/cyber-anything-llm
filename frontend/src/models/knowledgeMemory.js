import { API_BASE } from "@/utils/constants";
import { baseHeaders } from "@/utils/request";

const KnowledgeMemory = {
  learn: async function (
    slug,
    { content, triggerType = "composer_toggle", sourceChatId = null }
  ) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/learn`, {
      method: "POST",
      headers: baseHeaders(),
      body: JSON.stringify({ content, triggerType, sourceChatId }),
    })
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  getRun: async function (slug, runId) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/runs/${runId}`, {
      method: "GET",
      headers: baseHeaders(),
    })
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  retryRun: async function (slug, runId) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/runs/${runId}/retry`,
      {
        method: "POST",
        headers: baseHeaders(),
      }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  listMaterials: async function (slug, { q = "", archived = false } = {}) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (archived) params.set("archived", "true");
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/materials${qs}`, {
      method: "GET",
      headers: baseHeaders(),
    })
      .then((res) => res.json())
      .catch((e) => ({ materials: [], error: e.message }));
  },

  getReviewQueue: async function (slug, status = "pending") {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/review-queue?status=${encodeURIComponent(status)}`,
      {
        method: "GET",
        headers: baseHeaders(),
      }
    )
      .then((res) => res.json())
      .catch((e) => ({ actions: [], pendingCount: 0, error: e.message }));
  },

  resolveReviewAction: async function (
    slug,
    actionId,
    { decision, note = null, saveAsRejectedMaterial = false }
  ) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/review-queue/${actionId}/resolve`,
      {
        method: "POST",
        headers: baseHeaders(),
        body: JSON.stringify({ decision, note, saveAsRejectedMaterial }),
      }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  getMaterial: async function (slug, publicId) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/materials/${encodeURIComponent(publicId)}`,
      {
        method: "GET",
        headers: baseHeaders(),
      }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  updateMaterial: async function (slug, publicId, payload) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/materials/${encodeURIComponent(publicId)}`,
      {
        method: "PATCH",
        headers: baseHeaders(),
        body: JSON.stringify(payload),
      }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  archiveMaterial: async function (slug, publicId) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/materials/${encodeURIComponent(publicId)}/archive`,
      { method: "POST", headers: baseHeaders() }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  restoreMaterial: async function (slug, publicId) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/materials/${encodeURIComponent(publicId)}/restore`,
      { method: "POST", headers: baseHeaders() }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  permanentDeleteMaterial: async function (slug, publicId) {
    return fetch(
      `${API_BASE}/workspaces/${slug}/knowledge/materials/${encodeURIComponent(publicId)}/permanent`,
      { method: "DELETE", headers: baseHeaders() }
    )
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  getGraph: async function (slug) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/graph`, {
      method: "GET",
      headers: baseHeaders(),
    })
      .then((res) => res.json())
      .catch((e) => ({ nodes: [], edges: [], error: e.message }));
  },

  getSettings: async function (slug) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/settings`, {
      method: "GET",
      headers: baseHeaders(),
    })
      .then((res) => res.json())
      .catch((e) => ({ settings: null, error: e.message }));
  },

  updateSettings: async function (slug, settings) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/settings`, {
      method: "PATCH",
      headers: baseHeaders(),
      body: JSON.stringify(settings),
    })
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  exportBundle: async function (slug) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/export`, {
      method: "GET",
      headers: baseHeaders(),
    })
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },

  importBundle: async function (slug, bundle) {
    return fetch(`${API_BASE}/workspaces/${slug}/knowledge/import`, {
      method: "POST",
      headers: baseHeaders(),
      body: JSON.stringify(bundle),
    })
      .then((res) => res.json())
      .catch((e) => ({ error: e.message }));
  },
};

export default KnowledgeMemory;
