import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Brain,
  MagnifyingGlass,
  X,
  ArrowClockwise,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import ChatSidebar, { useKnowledgeSidebar } from "../ChatSidebar";
import KnowledgeMemory from "@/models/knowledgeMemory";

const STATUS_BADGE = {
  CONFIRMED: "bg-emerald-500/20 text-emerald-300 light:text-emerald-700",
  PROPOSED: "bg-sky-500/20 text-sky-300 light:text-sky-700",
  IDEA: "bg-amber-500/20 text-amber-300 light:text-amber-700",
  SUPERSEDED: "bg-zinc-500/20 text-zinc-400 light:text-slate-500",
  REJECTED: "bg-rose-500/20 text-rose-300 light:text-rose-700",
};

export default function KnowledgeMemorySidebar({ workspace }) {
  const { sidebarOpen, closeSidebar } = useKnowledgeSidebar();
  const [materials, setMaterials] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [query, setQuery] = useState("");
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

  return (
    <ChatSidebar isOpen={sidebarOpen}>
      <div className="h-full w-full flex flex-col bg-zinc-900 light:bg-white border-l border-zinc-800 light:border-slate-200 text-white light:text-slate-900 md:rounded-[16px] md:ml-3 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 light:border-slate-200">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-sky-400 light:text-sky-600" />
            <h3 className="text-sm font-semibold">Knowledge Memory</h3>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                {pendingCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {workspace?.slug && (
              <Link
                to={`/workspace/${workspace.slug}/knowledge`}
                className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
                title="Open full Knowledge Memory Manager"
              >
                <ArrowSquareOut size={15} />
              </Link>
            )}
            <button
              type="button"
              onClick={fetchMaterials}
              className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
              aria-label="Refresh Materials"
            >
              <ArrowClockwise size={15} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={closeSidebar}
              className="p-1.5 rounded hover:bg-zinc-800 light:hover:bg-slate-100 text-zinc-400 hover:text-white light:hover:text-slate-800"
              aria-label="Close Knowledge Memory"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-3 py-2.5 border-b border-zinc-800 light:border-slate-200">
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-800 light:bg-slate-100">
            <MagnifyingGlass size={14} className="text-zinc-400 flex-shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Materials..."
              className="w-full bg-transparent text-xs text-white light:text-slate-800 placeholder:text-zinc-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
          {loading && materials.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-6">
              Loading Materials...
            </p>
          ) : materials.length === 0 ? (
            <div className="text-center py-8 px-3">
              <p className="text-xs text-zinc-400">
                No Materials yet. Use <code className="px-1 py-0.5 rounded bg-zinc-800 light:bg-slate-200">/learn</code> in chat to teach this Workspace.
              </p>
            </div>
          ) : (
            materials.map((mat) => (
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
                          STATUS_BADGE[mat.status] || "bg-zinc-700 text-zinc-300"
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
    </ChatSidebar>
  );
}
