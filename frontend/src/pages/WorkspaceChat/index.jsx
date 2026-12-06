import React, { useEffect, useState } from "react";
import { default as WorkspaceChatContainer } from "@/components/WorkspaceChat";
import Sidebar from "@/components/Sidebar";
import { useNavigate, useParams } from "react-router-dom";
import Workspace from "@/models/workspace";
import PasswordModal, { usePasswordModal } from "@/components/Modals/Password";
import { isMobile } from "react-device-detect";
import { FullScreenLoader } from "@/components/Preloader";
import { LAST_VISITED_WORKSPACE } from "@/utils/constants";
import { useSplitConversation } from "@/components/contexts/SplitConversationContext";
import SplitChatPane from "@/components/WorkspaceChat/SplitChatPane";
import ConversationSelector from "@/components/WorkspaceChat/ConversationSelector";
import paths from "@/utils/paths";
import { Columns, Plus, ChatCircleText } from "@phosphor-icons/react";

export default function WorkspaceChat() {
  const { loading, requiresAuth, mode } = usePasswordModal();

  if (loading) return <FullScreenLoader />;
  if (requiresAuth !== false) {
    return <>{requiresAuth !== null && <PasswordModal mode={mode} />}</>;
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-zinc-950 light:bg-slate-50 flex">
      {!isMobile && <Sidebar />}
      <ShowWorkspaceChat />
    </div>
  );
}

function ShowWorkspaceChat() {
  const navigate = useNavigate();
  const { slug, threadSlug = null } = useParams();
  const { splitPanes, openNewSplitThread, closeAllSplitPanes } =
    useSplitConversation();
  const [workspace, setWorkspace] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [threads, setThreads] = useState([]);
  // Tracks which workspace `workspace` belongs to. While a new workspace's
  // data is in flight, we keep the previous workspace's chat mounted
  // (Slack/Linear-style transition) instead of flashing a loader.
  const [loadedSlug, setLoadedSlug] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Workspace.all().then((list) => {
      if (!cancelled && Array.isArray(list)) setWorkspaces(list);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    if (!slug) return;
    Workspace.threads.all(slug).then((res) => {
      if (!cancelled && Array.isArray(res?.threads)) {
        setThreads(res.threads);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [slug, threadSlug]);

  useEffect(() => {
    let cancelled = false;

    async function getWorkspace() {
      if (!slug) return;
      const _workspace = await Workspace.bySlug(slug);
      if (cancelled) return;
      if (!_workspace) {
        setWorkspace(null);
        setLoadedSlug(slug);
        return;
      }

      const [suggestedMessages, { showAgentCommand }] = await Promise.all([
        Workspace.getSuggestedMessages(slug),
        Workspace.agentCommandAvailable(slug),
      ]);
      if (cancelled) return;

      setWorkspace({
        ..._workspace,
        suggestedMessages,
        showAgentCommand,
      });
      setLoadedSlug(slug);
      localStorage.setItem(
        LAST_VISITED_WORKSPACE,
        JSON.stringify({
          slug: _workspace.slug,
          name: _workspace.name,
        })
      );
    }
    getWorkspace();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const showSplitLayout = !isMobile && splitPanes.length > 0;

  if (!showSplitLayout) {
    return (
      <WorkspaceChatContainer
        loading={loadedSlug !== slug}
        workspace={workspace}
      />
    );
  }

  async function handlePrimaryNewThread() {
    if (!slug) return;
    const { thread } = await Workspace.threads.new(slug);
    if (!thread) return;
    setThreads((prev) => [thread, ...prev]);
    navigate(paths.workspace.thread(slug, thread.slug));
  }

  function handlePrimaryWorkspaceChange(e) {
    const nextSlug = e.target.value;
    if (!nextSlug || nextSlug === slug) return;
    navigate(paths.workspace.chat(nextSlug));
  }

  function handlePrimaryThreadChange(nextSlug) {
    if (!nextSlug) {
      navigate(paths.workspace.chat(slug));
      return;
    }
    navigate(paths.workspace.thread(slug, nextSlug));
  }

  return (
    <div
      style={{ height: "calc(100% - 32px)" }}
      className="flex-1 min-w-0 flex gap-3 md:ml-[2px] md:mr-[16px] md:my-[16px] overflow-hidden"
    >
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <div className="relative z-30 flex items-center justify-between gap-2 px-3 py-1.5 mb-1.5 rounded-xl bg-zinc-900/90 light:bg-white border border-zinc-800 light:border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <ChatCircleText
              size={15}
              className="text-emerald-400 light:text-emerald-600 flex-shrink-0"
            />
            <select
              value={slug || ""}
              onChange={handlePrimaryWorkspaceChange}
              className="bg-zinc-800 light:bg-slate-100 text-zinc-200 light:text-slate-800 text-xs font-semibold rounded-md px-2 py-0.5 border border-zinc-700 light:border-slate-300 focus:outline-none max-w-[140px] truncate"
              aria-label="Select workspace for primary pane"
            >
              {workspaces.length === 0 && (
                <option value={slug}>{workspace?.name || slug}</option>
              )}
              {workspaces.map((ws) => (
                <option key={ws.slug} value={ws.slug}>
                  {ws.name}
                </option>
              ))}
            </select>
            <span className="text-zinc-600 light:text-slate-300 text-xs">
              /
            </span>
            <ConversationSelector
              threads={threads}
              value={threadSlug || null}
              onChange={handlePrimaryThreadChange}
              ariaLabel="Select conversation for primary pane"
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {workspace?.slug && (
              <button
                type="button"
                onClick={handlePrimaryNewThread}
                title="New thread in primary pane"
                className="p-1 rounded-md text-zinc-400 hover:text-white light:hover:text-slate-900 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
              >
                <Plus size={14} />
              </button>
            )}
            {splitPanes.length < 2 && workspace?.slug && (
              <button
                type="button"
                onClick={() => openNewSplitThread(workspace.slug)}
                title="Add another split conversation"
                className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-zinc-300 light:text-slate-700 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
              >
                <Plus size={12} />
                Split
              </button>
            )}
            <button
              type="button"
              onClick={closeAllSplitPanes}
              title="Exit split view"
              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-zinc-400 hover:text-white light:hover:text-slate-900 hover:bg-zinc-800 light:hover:bg-slate-100 transition-colors"
            >
              <Columns size={12} />
              Single view
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 flex">
          <WorkspaceChatContainer
            loading={loadedSlug !== slug}
            workspace={workspace}
            isSplitPane={true}
          />
        </div>
      </div>

      {splitPanes.map((pane) => (
        <SplitChatPane key={pane.id} pane={pane} />
      ))}
    </div>
  );
}
