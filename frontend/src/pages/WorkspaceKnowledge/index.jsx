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
      const [qRes, mRes] = await Promise.all([
        KnowledgeMemory.getReviewQueue(slug, "pending"),
        KnowledgeMemory.listMaterials(slug),
      ]);
      setActions(Array.isArray(qRes?.actions) ? qRes.actions : []);
      setMaterials(Array.isArray(mRes?.materials) ? mRes.materials : []);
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
