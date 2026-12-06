import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import Workspace from "@/models/workspace";
import { v4 as uuidv4 } from "uuid";

const STORAGE_KEY = "anythingllm_split_conversation_panes";
const MAX_SPLIT_PANES = 2; // Up to 3 total panes (1 primary + 2 split)

const SplitConversationContext = createContext({
  splitPanes: [],
  openSplitPane: () => {},
  openNewSplitThread: async () => {},
  updateSplitPane: () => {},
  closeSplitPane: () => {},
  closeAllSplitPanes: () => {},
});

function loadInitialPanes() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p) =>
          p && typeof p.id === "string" && typeof p.workspaceSlug === "string"
      )
      .slice(0, MAX_SPLIT_PANES);
  } catch {
    return [];
  }
}

export function SplitConversationProvider({ children }) {
  const [splitPanes, setSplitPanes] = useState(loadInitialPanes);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(splitPanes));
    } catch {
      // ignore storage errors
    }
  }, [splitPanes]);

  const openSplitPane = useCallback(
    ({ workspaceSlug, threadSlug = null, title = null }) => {
      if (!workspaceSlug) return;
      setSplitPanes((prev) => {
        const exists = prev.some(
          (p) =>
            p.workspaceSlug === workspaceSlug &&
            (p.threadSlug || null) === (threadSlug || null)
        );
        if (exists) return prev;
        const nextPane = {
          id: uuidv4(),
          workspaceSlug,
          threadSlug: threadSlug || null,
          title: title || null,
        };
        if (prev.length >= MAX_SPLIT_PANES) {
          return [...prev.slice(0, MAX_SPLIT_PANES - 1), nextPane];
        }
        return [...prev, nextPane];
      });
    },
    []
  );

  const openNewSplitThread = useCallback(
    async (workspaceSlug) => {
      if (!workspaceSlug) return null;
      const { thread } = await Workspace.threads.new(workspaceSlug);
      if (!thread) return null;
      openSplitPane({
        workspaceSlug,
        threadSlug: thread.slug,
        title: thread.name || "New Thread",
      });
      return thread;
    },
    [openSplitPane]
  );

  const updateSplitPane = useCallback((paneId, updates) => {
    setSplitPanes((prev) =>
      prev.map((pane) => (pane.id === paneId ? { ...pane, ...updates } : pane))
    );
  }, []);

  const closeSplitPane = useCallback((paneId) => {
    setSplitPanes((prev) => prev.filter((pane) => pane.id !== paneId));
  }, []);

  const closeAllSplitPanes = useCallback(() => {
    setSplitPanes([]);
  }, []);

  return (
    <SplitConversationContext.Provider
      value={{
        splitPanes,
        openSplitPane,
        openNewSplitThread,
        updateSplitPane,
        closeSplitPane,
        closeAllSplitPanes,
      }}
    >
      {children}
    </SplitConversationContext.Provider>
  );
}

export function useSplitConversation() {
  return useContext(SplitConversationContext);
}
