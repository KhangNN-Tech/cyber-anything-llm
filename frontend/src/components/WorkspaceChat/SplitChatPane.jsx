import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  ArrowsOutSimple,
  Plus,
  ChatCircleText,
} from "@phosphor-icons/react";
import Workspace from "@/models/workspace";
import WorkspaceChatContainer from "./index";
import ConversationSelector from "./ConversationSelector";
import { useSplitConversation } from "@/components/contexts/SplitConversationContext";
import paths from "@/utils/paths";

export default function SplitChatPane({ pane }) {
  const navigate = useNavigate();
  const { updateSplitPane, closeSplitPane } = useSplitConversation();
  const [workspace, setWorkspace] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [threads, setThreads] = useState([]);
  const [pendingMessage, setPendingMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Workspace.all().then((list) => {
      if (!cancelled && Array.isArray(list)) setWorkspaces(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadWorkspace() {
      if (!pane?.workspaceSlug) return;
      const _workspace = await Workspace.bySlug(pane.workspaceSlug);
      if (cancelled) return;
      if (!_workspace) {
        setWorkspace(null);
        setLoadedSlug(pane.workspaceSlug);
        return;
      }

      const [suggestedMessages, { showAgentCommand }, threadRes] =
        await Promise.all([
          Workspace.getSuggestedMessages(pane.workspaceSlug),
          Workspace.agentCommandAvailable(pane.workspaceSlug),
          Workspace.threads.all(pane.workspaceSlug),
        ]);
      if (cancelled) return;

      setWorkspace({
        ..._workspace,
        suggestedMessages,
        showAgentCommand,
      });
      setThreads(Array.isArray(threadRes?.threads) ? threadRes.threads : []);
      setLoadedSlug(pane.workspaceSlug);
    }
    loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [pane?.workspaceSlug, pane?.threadSlug]);

  async function handleNewThread() {
    if (!pane?.workspaceSlug) return;
    const { thread } = await Workspace.threads.new(pane.workspaceSlug);
    if (!thread) return;
    setThreads((prev) => [thread, ...prev]);
    updateSplitPane(pane.id, {
      threadSlug: thread.slug,
      title: thread.name || "New Thread",
    });
  }

  function handlePromoteToMain() {
    if (!pane?.workspaceSlug) return;
    const target = pane.threadSlug
      ? paths.workspace.thread(pane.workspaceSlug, pane.threadSlug)
      : paths.workspace.chat(pane.workspaceSlug);
    closeSplitPane(pane.id);
    navigate(target);
  }

  function handleWorkspaceSelect(e) {
    const nextSlug = e.target.value;
    if (!nextSlug || nextSlug === pane.workspaceSlug) return;
    const found = workspaces.find((w) => w.slug === nextSlug);
    setPendingMessage(null);
    updateSplitPane(pane.id, {
      workspaceSlug: nextSlug,
      threadSlug: null,
      title: found?.name || nextSlug,
    });
  }

  function handleThreadSelect(nextSlug) {
    const found = threads.find((t) => t.slug === nextSlug);
    setPendingMessage(null);
    updateSplitPane(pane.id, {
      threadSlug: nextSlug || null,
      title: found?.name || (nextSlug ? "Conversation" : "Default Thread"),
    });
  }

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
      <div className="relative z-30 flex items-center justify-between gap-2 px-3 py-1.5 mb-1.5 rounded-xl bg-zinc-900/90 light:bg-white border border-zinc-800 light:border-slate-200 flex-shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <ChatCircleText
            size={15}
            className="text-sky-400 light:text-sky-600 flex-shrink-0"
          />
          <select
            value={pane.workspaceSlug || ""}
            onChange={handleWorkspaceSelect}
            className="bg-zinc-800 light:bg-slate-100 text-zinc-200 light:text-slate-800 text-xs font-semibold rounded-md px-2 py-0.5 border border-zinc-700 light:border-slate-300 focus:outline-none max-w-[140px] truncate"
            aria-label="Select workspace for split pane"
          >
            {workspaces.length === 0 && (
              <option value={pane.workspaceSlug}>
                {workspace?.name || pane.workspaceSlug}
              </option>
            )}
            {workspaces.map((ws) => (
              <option key={ws.slug} value={ws.slug}>
                {ws.name}
              </option>
            ))}
          </select>
          <span className="text-zinc-600 light:text-slate-300 text-xs">/</span>
          <ConversationSelector
            threads={threads}
            value={pane.threadSlug || null}
            onChange={handleThreadSelect}
            ariaLabel="Select conversation for split pane"
          />
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={handleNewThread}
            title="New thread in this split pane"
            className="p-1 rounded-md text-zinc-400 hover:text-white light:hover:text-slate-900 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            onClick={handlePromoteToMain}
            title="Open in main view"
            className="p-1 rounded-md text-zinc-400 hover:text-white light:hover:text-slate-900 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
          >
            <ArrowsOutSimple size={14} />
          </button>
          <button
            type="button"
            onClick={() => closeSplitPane(pane.id)}
            title="Close split pane"
            className="p-1 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        <WorkspaceChatContainer
          loading={loadedSlug !== pane.workspaceSlug}
          workspace={workspace}
          overrideThreadSlug={pane.threadSlug}
          paneId={pane.id}
          isSplitPane={true}
          initialPendingMessage={pendingMessage}
          onClearPendingMessage={() => setPendingMessage(null)}
          onSwitchThread={(wsSlug, newThreadSlug, pendingPayload) => {
            if (pendingPayload?.message) {
              setPendingMessage(pendingPayload);
            }
            updateSplitPane(pane.id, {
              workspaceSlug: wsSlug,
              threadSlug: newThreadSlug,
            });
          }}
        />
      </div>
    </div>
  );
}
