import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Brain,
  MagnifyingGlass,
  X,
  ArrowClockwise,
  ArrowSquareOut,
  WarningCircle,
  CheckCircle,
} from "@phosphor-icons/react";
import ChatSidebar, { useKnowledgeSidebar } from "../ChatSidebar";
import KnowledgeMemory from "@/models/knowledgeMemory";
import showToast from "@/utils/toast";

const STATUS_BADGE = {
  CONFIRMED: "bg-emerald-500/20 text-emerald-300 light:text-emerald-700",
  PROPOSED: "bg-sky-500/20 text-sky-300 light:text-sky-700",
  IDEA: "bg-amber-500/20 text-amber-300 light:text-amber-700",
  SUPERSEDED: "bg-zinc-500/20 text-zinc-400 light:text-slate-500",
  REJECTED: "bg-rose-500/20 text-rose-300 light:text-rose-700",
};

const STATUS_FILTERS = ["ALL", "CONFIRMED", "PROPOSED", "SUPERSEDED"];

export default function KnowledgeMemorySidebar({ workspace }) {
  const { t } = useTranslation();
  const { sidebarOpen, closeSidebar } = useKnowledgeSidebar();
  const [materials, setMaterials] = useState([]);
  const [pendingActions, setPendingActions] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [activeRun, setActiveRun] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchMaterials = useCallback(async () => {
    if (!workspace?.slug) return;
    setLoading(true);
    try {
      const [matRes, queueRes] = await Promise.all([
        KnowledgeMemory.listMaterials(workspace.slug, { q: query.trim() }),
        KnowledgeMemory.getReviewQueue(workspace.slug, "pending"),
      ]);
      setMaterials(Array.isArray(matRes?.materials) ? matRes.materials : []);
      setPendingActions(
        Array.isArray(queueRes?.actions) ? queueRes.actions : []
      );
      setPendingCount(Number(queueRes?.pendingCount || 0));
    } finally {
      setLoading(false);
    }
  }, [workspace?.slug, query]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const timer = setTimeout(fetchMaterials, 150);
    return () => clearTimeout(timer);
  }, [sidebarOpen, fetchMaterials]);

  useEffect(() => {
    function handleRunCreated(e) {
      const { slug, runId } = e.detail || {};
      if (!slug || slug !== workspace?.slug || !runId) return;
      setActiveRun({ id: runId, status: "pending", resultSummary: null });
    }
    window.addEventListener("knowledge-memory-run-created", handleRunCreated);
    return () =>
      window.removeEventListener(
        "knowledge-memory-run-created",
        handleRunCreated
      );
  }, [workspace?.slug]);

  useEffect(() => {
    if (
      !activeRun?.id ||
      !workspace?.slug ||
      (activeRun.status !== "pending" && activeRun.status !== "running")
    ) {
      return;
    }
    const timer = setInterval(async () => {
      const res = await KnowledgeMemory.getRun(workspace.slug, activeRun.id);
      if (res?.run) {
        setActiveRun(res.run);
        if (res.run.status === "completed") {
          fetchMaterials();
        }
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [activeRun?.id, activeRun?.status, workspace?.slug, fetchMaterials]);

  async function handleRetryRun() {
    if (!activeRun?.id || !workspace?.slug) return;
    const res = await KnowledgeMemory.retryRun(workspace.slug, activeRun.id);
    if (res?.error) {
      showToast(res.error, "error");
    } else if (res?.run) {
      setActiveRun(res.run);
    }
  }

  async function handleQuickResolve(actionId, decision) {
    if (!workspace?.slug) return;
    const res = await KnowledgeMemory.resolveReviewAction(
      workspace.slug,
      actionId,
      { decision }
    );
    if (res?.error) {
      showToast(res.error, "error");
      return;
    }
    showToast(t("knowledge_memory.review_resolved"), "success");
    fetchMaterials();
  }

  const filteredMaterials =
    statusFilter === "ALL"
      ? materials
      : materials.filter((m) => m.status === statusFilter);

  return (
    <ChatSidebar isOpen={sidebarOpen}>
      <div className="h-full w-full md:pl-3">
        <div className="h-full w-full flex flex-col bg-zinc-900 light:bg-white border border-zinc-800 light:border-slate-200 text-white light:text-slate-900 md:rounded-[16px] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 light:border-slate-200">
            <div className="flex items-center gap-2">
              <Brain size={18} className="text-sky-400 light:text-sky-600" />
              <h3 className="text-sm font-semibold">
                {t("knowledge_memory.title")}
              </h3>
              {pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowReviewPanel((v) => !v)}
                  className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white hover:bg-rose-600"
                  title={t("knowledge_memory.toggle_review_queue")}
                >
                  {pendingCount}
                </button>
              )}
            </div>
            <div className="flex items-center gap-1">
              {workspace?.slug && (
                <Link
                  to={`/workspace/${workspace.slug}/knowledge`}
                  className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
                  title={t("knowledge_memory.open_manager")}
                >
                  <ArrowSquareOut size={15} />
                </Link>
              )}
              <button
                type="button"
                onClick={fetchMaterials}
                className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
                aria-label={t("knowledge_memory.refresh")}
              >
                <ArrowClockwise
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
              <button
                type="button"
                onClick={closeSidebar}
                className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
                aria-label={t("knowledge_memory.close")}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {activeRun && (
            <div className="px-3 py-2 border-b border-zinc-800 light:border-slate-200 bg-zinc-800/60 light:bg-slate-50 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {activeRun.status === "failed" ? (
                  <WarningCircle
                    size={14}
                    className="text-rose-400 flex-shrink-0"
                  />
                ) : activeRun.status === "completed" ? (
                  <CheckCircle
                    size={14}
                    className="text-emerald-400 flex-shrink-0"
                  />
                ) : (
                  <ArrowClockwise
                    size={14}
                    className="text-sky-400 animate-spin flex-shrink-0"
                  />
                )}
                <span className="truncate">
                  {activeRun.status === "failed"
                    ? activeRun.errorMessage || t("knowledge_memory.run_failed")
                    : activeRun.status === "completed"
                      ? t("knowledge_memory.run_completed", {
                          count:
                            activeRun.resultSummary?.createdMaterials?.length ||
                            0,
                        })
                      : t("knowledge_memory.run_in_progress")}
                </span>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {activeRun.status === "failed" && (
                  <button
                    type="button"
                    onClick={handleRetryRun}
                    className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium"
                  >
                    {t("knowledge_memory.retry")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveRun(null)}
                  className="text-zinc-400 hover:text-white"
                  aria-label={t("knowledge_memory.dismiss")}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          )}

          <div className="px-3 py-2.5 border-b border-zinc-800 light:border-slate-200 space-y-2">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-800 light:bg-slate-100">
              <MagnifyingGlass
                size={14}
                className="text-zinc-400 flex-shrink-0"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("knowledge_memory.search_placeholder")}
                className="w-full bg-transparent text-xs text-white light:text-slate-800 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                    statusFilter === st
                      ? "bg-sky-500 text-white"
                      : "bg-zinc-800 light:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
                  }`}
                >
                  {t(`knowledge_memory.status_${st.toLowerCase()}`)}
                </button>
              ))}
            </div>
          </div>

          {showReviewPanel && pendingActions.length > 0 && (
            <div className="px-3 py-2.5 border-b border-zinc-800 light:border-slate-200 bg-rose-500/5 space-y-2 max-h-56 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-rose-300 light:text-rose-700">
                  {t("knowledge_memory.quick_review_title")} ({pendingCount})
                </span>
                <button
                  type="button"
                  onClick={() => setShowReviewPanel(false)}
                  className="text-[10px] text-zinc-400 hover:text-white"
                >
                  {t("knowledge_memory.hide")}
                </button>
              </div>
              {pendingActions.slice(0, 5).map((action) => (
                <div
                  key={action.id}
                  className="p-2 rounded bg-zinc-800/80 light:bg-white border border-rose-500/30 space-y-1.5"
                >
                  <p className="text-[11px] font-medium line-clamp-1">
                    {action.proposedTitle}
                  </p>
                  <p className="text-[11px] text-zinc-400 line-clamp-2">
                    {action.proposedContent}
                  </p>
                  <div className="flex items-center gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickResolve(action.id, "accept_evolution")
                      }
                      className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px]"
                    >
                      {t("knowledge_memory.accept_evolution")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickResolve(action.id, "keep_both")}
                      className="px-1.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px]"
                    >
                      {t("knowledge_memory.keep_both")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickResolve(action.id, "reject")}
                      className="px-1.5 py-0.5 rounded bg-zinc-700 hover:bg-zinc-600 text-white text-[10px]"
                    >
                      {t("knowledge_memory.reject")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
            {loading && filteredMaterials.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-6">
                {t("knowledge_memory.loading")}
              </p>
            ) : filteredMaterials.length === 0 ? (
              <div className="text-center py-8 px-3">
                <p className="text-xs text-zinc-400">
                  {t("knowledge_memory.empty_hint")}
                </p>
              </div>
            ) : (
              filteredMaterials.map((mat) => (
                <div
                  key={mat.publicId}
                  className="p-3 rounded-lg bg-zinc-800/70 light:bg-slate-50 border border-zinc-700/60 light:border-slate-200 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-400">
                      {mat.publicId}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-700/70 light:bg-slate-200 text-zinc-300 light:text-slate-700">
                        {mat.kind}
                      </span>
                      {mat.status && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            STATUS_BADGE[mat.status] ||
                            "bg-zinc-700 text-zinc-300"
                          }`}
                        >
                          {mat.status}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-medium text-white light:text-slate-900">
                    {mat.title}
                  </p>
                  <p className="text-xs text-zinc-300 light:text-slate-600 line-clamp-3">
                    {mat.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ChatSidebar>
  );
}
