import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Brain, CheckCircle, Scales, XCircle } from "@phosphor-icons/react";
import KnowledgeMemory from "@/models/knowledgeMemory";
import showToast from "@/utils/toast";

export default function WorkspaceKnowledgePage() {
  const { slug } = useParams();
  const [activeTab, setActiveTab] = useState("review");
  const [actions, setActions] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [settings, setSettings] = useState({
    knowledgeMemoryEnabled: true,
    knowledgeAllowMemberReview: false,
  });
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});
  const [saveRejected, setSaveRejected] = useState({});
  const [editingMat, setEditingMat] = useState(null);
  const [editMode, setEditMode] = useState("correction");
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editReason, setEditReason] = useState("");

  function openEdit(mat) {
    setEditingMat(mat);
    setEditMode("correction");
    setEditTitle(mat.title);
    setEditContent(mat.content);
    setEditReason("");
  }

  async function handleSaveEdit() {
    if (!editingMat) return;
    const res = await KnowledgeMemory.updateMaterial(slug, editingMat.publicId, {
      mode: editMode,
      title: editTitle,
      content: editContent,
      reason: editReason || null,
    });
    if (res?.error) {
      showToast(res.error, "error");
      return;
    }
    showToast(
      editMode === "evolution"
        ? `Created evolved Material ${res.material?.publicId}.`
        : `Saved Correction for ${editingMat.publicId}.`,
      "success"
    );
    setEditingMat(null);
    await loadAll();
  }

  async function handleArchive(publicId) {
    const res = await KnowledgeMemory.archiveMaterial(slug, publicId);
    if (res?.error) showToast(res.error, "error");
    else {
      showToast(`Archived ${publicId}.`, "success");
      await loadAll();
    }
  }

  async function handlePermanentDelete(publicId) {
    if (!window.confirm(`Permanently delete ${publicId}? This cannot be undone.`))
      return;
    const res = await KnowledgeMemory.permanentDeleteMaterial(slug, publicId);
    if (res?.error) showToast(res.error, "error");
    else {
      showToast(`Deleted ${publicId}.`, "success");
      await loadAll();
    }
  }

  const loadAll = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const [qRes, mRes, gRes, sRes] = await Promise.all([
        KnowledgeMemory.getReviewQueue(slug, "pending"),
        KnowledgeMemory.listMaterials(slug),
        KnowledgeMemory.getGraph(slug),
        KnowledgeMemory.getSettings(slug),
      ]);
      setActions(Array.isArray(qRes?.actions) ? qRes.actions : []);
      setMaterials(Array.isArray(mRes?.materials) ? mRes.materials : []);
      setGraph({
        nodes: Array.isArray(gRes?.nodes) ? gRes.nodes : [],
        edges: Array.isArray(gRes?.edges) ? gRes.edges : [],
      });
      if (sRes?.settings) setSettings(sRes.settings);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleResolve(actionId, decision) {
    const res = await KnowledgeMemory.resolveReviewAction(slug, actionId, {
      decision,
      note: notes[actionId] || null,
      saveAsRejectedMaterial: Boolean(saveRejected[actionId]),
    });
    if (res?.error) {
      showToast(res.error, "error");
      return;
    }
    showToast("Review Queue item resolved.", "success");
    await loadAll();
  }

  return (
    <div className="w-screen h-screen overflow-y-auto bg-zinc-950 light:bg-slate-50 text-white light:text-slate-900 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-zinc-800 light:border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <Link
              to={`/workspace/${slug}`}
              className="p-2 rounded-lg bg-zinc-800 light:bg-slate-200 hover:bg-zinc-700 light:hover:bg-slate-300"
              aria-label="Back to Workspace Chat"
            >
              <ArrowLeft size={18} />
            </Link>
            <Brain size={24} className="text-sky-400 light:text-sky-600" />
            <div>
              <h1 className="text-lg font-semibold">Knowledge Memory</h1>
              <p className="text-xs text-zinc-400">Workspace: {slug}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                activeTab === "review"
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 light:bg-slate-200 text-zinc-300 light:text-slate-700"
              }`}
            >
              Review Queue ({actions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("materials")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                activeTab === "materials"
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 light:bg-slate-200 text-zinc-300 light:text-slate-700"
              }`}
            >
              Materials ({materials.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("graph")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                activeTab === "graph"
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 light:bg-slate-200 text-zinc-300 light:text-slate-700"
              }`}
            >
              Knowledge Graph
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                activeTab === "settings"
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 light:bg-slate-200 text-zinc-300 light:text-slate-700"
              }`}
            >
              Settings & Backup
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-zinc-400">Loading Knowledge Memory...</p>
        ) : activeTab === "review" ? (
          actions.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900/60 light:bg-white">
              <p className="text-sm text-zinc-400">
                Review Queue is clear. No pending contradictions or evolution proposals.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {actions.map((action) => (
                <div
                  key={action.id}
                  className="p-5 rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900 light:bg-white space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 light:text-rose-700">
                      {action.actionType}
                    </span>
                    {action.reasoning && (
                      <span className="text-xs text-zinc-400">
                        {action.reasoning}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-lg bg-zinc-800/70 light:bg-slate-100 border border-zinc-700 light:border-slate-200">
                      <p className="text-[11px] font-mono text-zinc-400 mb-1">
                        EXISTING {action.targetMaterial?.publicId || "—"} ({action.targetMaterial?.status || "N/A"})
                      </p>
                      <p className="text-sm font-semibold mb-1">
                        {action.targetMaterial?.title || "No existing target"}
                      </p>
                      <p className="text-xs text-zinc-300 light:text-slate-700 whitespace-pre-wrap">
                        {action.targetMaterial?.content || "—"}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-sky-950/30 light:bg-sky-50 border border-sky-700/40 light:border-sky-200">
                      <p className="text-[11px] font-mono text-sky-300 light:text-sky-700 mb-1">
                        PROPOSED ({action.payload?.kind || "fact"})
                      </p>
                      <p className="text-sm font-semibold mb-1">
                        {action.payload?.title}
                      </p>
                      <p className="text-xs text-zinc-200 light:text-slate-700 whitespace-pre-wrap">
                        {action.payload?.content}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-zinc-800 light:border-slate-200">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                      <input
                        type="text"
                        value={notes[action.id] || ""}
                        onChange={(e) =>
                          setNotes((prev) => ({
                            ...prev,
                            [action.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional resolution note..."
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-zinc-800 light:bg-slate-100 border border-zinc-700 light:border-slate-300 focus:outline-none"
                      />
                      <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(saveRejected[action.id])}
                          onChange={(e) =>
                            setSaveRejected((prev) => ({
                              ...prev,
                              [action.id]: e.target.checked,
                            }))
                          }
                        />
                        Save as REJECTED Material
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolve(action.id, "accept_evolution")}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
                      >
                        <CheckCircle size={15} /> Accept Evolution
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(action.id, "keep_both")}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
                      >
                        <Scales size={15} /> Keep Both
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(action.id, "reject")}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white"
                      >
                        <XCircle size={15} /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "graph" ? (
          <KnowledgeGraphView
            nodes={graph.nodes}
            edges={graph.edges}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
          />
        ) : activeTab === "settings" ? (
          <div className="p-6 rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900 light:bg-white space-y-5 max-w-2xl">
            <h2 className="text-base font-semibold">Workspace Knowledge Settings</h2>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.knowledgeMemoryEnabled)}
                onChange={async (e) => {
                  const next = {
                    ...settings,
                    knowledgeMemoryEnabled: e.target.checked,
                  };
                  setSettings(next);
                  const r = await KnowledgeMemory.updateSettings(slug, next);
                  if (r?.error) showToast(r.error, "error");
                  else showToast("Settings updated.", "success");
                }}
              />
              Enable Knowledge Memory Recall in Workspace Chat
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.knowledgeAllowMemberReview)}
                onChange={async (e) => {
                  const next = {
                    ...settings,
                    knowledgeAllowMemberReview: e.target.checked,
                  };
                  setSettings(next);
                  const r = await KnowledgeMemory.updateSettings(slug, next);
                  if (r?.error) showToast(r.error, "error");
                  else showToast("Settings updated.", "success");
                }}
              />
              Allow regular Workspace members to resolve Review Queue items
            </label>
            <div className="pt-4 border-t border-zinc-800 light:border-slate-200 flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  const bundle = await KnowledgeMemory.exportBundle(slug);
                  if (bundle?.error) return showToast(bundle.error, "error");
                  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `knowledge-memory-${slug}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
              >
                Export JSON Backup
              </button>
              <label className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-800 light:bg-slate-200 hover:bg-zinc-700 cursor-pointer">
                Import JSON Backup
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const bundle = JSON.parse(await file.text());
                      const r = await KnowledgeMemory.importBundle(slug, bundle);
                      if (r?.error) showToast(r.error, "error");
                      else {
                        showToast(
                          `Imported ${r.importedMaterials} Materials and ${r.importedRelationships} Relationships.`,
                          "success"
                        );
                        await loadAll();
                      }
                    } catch {
                      showToast("Invalid JSON backup file.", "error");
                    }
                  }}
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {editingMat && (
              <div className="p-5 rounded-xl border border-sky-600/50 bg-zinc-900 light:bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">
                    Edit {editingMat.publicId} ({editingMat.status || "UNSET"})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingMat(null)}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                {editingMat.status === "CONFIRMED" && (
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="editMode"
                        value="correction"
                        checked={editMode === "correction"}
                        onChange={() => setEditMode("correction")}
                      />
                      Correction (fix typo in-place, record Revision)
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="editMode"
                        value="evolution"
                        checked={editMode === "evolution"}
                        onChange={() => setEditMode("evolution")}
                      />
                      Evolution (create new Material, SUPERSEDES old)
                    </label>
                  </div>
                )}
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg text-sm bg-zinc-800 light:bg-slate-100 border border-zinc-700 light:border-slate-300"
                />
                <textarea
                  rows={3}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg text-xs bg-zinc-800 light:bg-slate-100 border border-zinc-700 light:border-slate-300"
                />
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Reason for Correction / Evolution..."
                  className="w-full px-3 py-1.5 rounded-lg text-xs bg-zinc-800 light:bg-slate-100 border border-zinc-700 light:border-slate-300"
                />
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
                >
                  Save {editMode === "evolution" ? "Evolution" : "Correction"}
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {materials.map((mat) => (
                <div
                  key={mat.publicId}
                  className="p-4 rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900 light:bg-white space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-400">
                      {mat.publicId}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-800 light:bg-slate-100">
                      {mat.kind} · {mat.status || "UNSET"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold">{mat.title}</p>
                  <p className="text-xs text-zinc-300 light:text-slate-600 whitespace-pre-wrap">
                    {mat.content}
                  </p>
                  <div className="flex items-center gap-3 pt-2 border-t border-zinc-800 light:border-slate-200 text-xs">
                    <button
                      type="button"
                      onClick={() => openEdit(mat)}
                      className="text-sky-400 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(mat.publicId)}
                      className="text-amber-400 hover:underline"
                    >
                      Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePermanentDelete(mat.publicId)}
                      className="text-rose-400 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const NODE_COLORS = {
  CONFIRMED: "#10b981",
  PROPOSED: "#38bdf8",
  IDEA: "#f59e0b",
  SUPERSEDED: "#71717a",
  REJECTED: "#f43f5e",
};

function KnowledgeGraphView({ nodes, edges, selectedNodeId, onSelectNode }) {
  if (nodes.length === 0) {
    return (
      <div className="p-8 text-center rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900/60 light:bg-white">
        <p className="text-sm text-zinc-400">
          No Materials to visualize yet. Use /learn in chat to build your Knowledge Graph.
        </p>
      </div>
    );
  }

  const width = 760;
  const height = 420;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(cx, cy) - 65;

  const positions = new Map();
  nodes.forEach((node, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(nodes.length, 1);
    positions.set(node.publicId, {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  });

  const selectedNode = nodes.find((n) => n.publicId === selectedNodeId) || null;
  const connectedEdges = selectedNodeId
    ? edges.filter(
        (e) =>
          e.fromPublicId === selectedNodeId || e.toPublicId === selectedNodeId
      )
    : edges;

  const evolutionEdges = selectedNodeId
    ? connectedEdges.filter((e) => e.type === "SUPERSEDES")
    : edges.filter((e) => e.type === "SUPERSEDES");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 p-4 rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900 light:bg-white">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[420px] select-none"
        >
          {edges.map((edge) => {
            const p1 = positions.get(edge.fromPublicId);
            const p2 = positions.get(edge.toPublicId);
            if (!p1 || !p2) return null;
            const highlighted =
              !selectedNodeId ||
              edge.fromPublicId === selectedNodeId ||
              edge.toPublicId === selectedNodeId;
            return (
              <g key={edge.id} opacity={highlighted ? 0.9 : 0.15}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={edge.type === "CONTRADICTS" ? "#f43f5e" : "#64748b"}
                  strokeWidth={highlighted ? 2 : 1}
                  strokeDasharray={edge.type === "SUPERSEDES" ? "5,4" : undefined}
                />
                <text
                  x={(p1.x + p2.x) / 2}
                  y={(p1.y + p2.y) / 2 - 4}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#94a3b8"
                >
                  {edge.type}
                </text>
              </g>
            );
          })}

          {nodes.map((node) => {
            const pos = positions.get(node.publicId);
            if (!pos) return null;
            const isSelected = node.publicId === selectedNodeId;
            return (
              <g
                key={node.publicId}
                onClick={() =>
                  onSelectNode(isSelected ? null : node.publicId)
                }
                className="cursor-pointer"
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 18 : 14}
                  fill={NODE_COLORS[node.status] || "#94a3b8"}
                  stroke={isSelected ? "#ffffff" : "none"}
                  strokeWidth={2}
                />
                <text
                  x={pos.x}
                  y={pos.y + 26}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                >
                  {node.title.slice(0, 18)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="p-4 rounded-xl border border-zinc-800 light:border-slate-200 bg-zinc-900 light:bg-white space-y-4">
        <h3 className="text-sm font-semibold">
          {selectedNode ? selectedNode.publicId : "Evolution Timeline & Details"}
        </h3>
        {selectedNode ? (
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-sm">{selectedNode.title}</p>
            <p className="text-zinc-300 light:text-slate-600">
              {selectedNode.content}
            </p>
            <p className="text-zinc-400">
              Status: {selectedNode.status} · Kind: {selectedNode.kind}
            </p>
          </div>
        ) : (
          <p className="text-xs text-zinc-400">
            Click any node to highlight its 1-hop Relationships and inspect Evolution lineage.
          </p>
        )}

        <div className="pt-3 border-t border-zinc-800 light:border-slate-200 space-y-2">
          <p className="text-xs font-semibold uppercase text-zinc-400">
            Evolution Lineage (SUPERSEDES)
          </p>
          {evolutionEdges.length === 0 ? (
            <p className="text-xs text-zinc-500">No evolution chains recorded yet.</p>
          ) : (
            evolutionEdges.map((e) => (
              <div
                key={e.id}
                className="p-2 rounded bg-zinc-800/70 light:bg-slate-100 text-xs font-mono"
              >
                {e.fromPublicId} → SUPERSEDES → {e.toPublicId}
                {e.note && (
                  <p className="font-sans text-[11px] text-zinc-400 mt-0.5">
                    {e.note}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
