import { v4 } from "uuid";
import Workspace from "@/models/workspace";
import handleChat, { ABORT_STREAM_EVENT } from "@/utils/chat";
import handleSocketResponse, {
  AGENT_SESSION_END,
  AGENT_SESSION_START,
  agentEventLoadingState,
  setAgentSessionActive,
  setAgentSessionSocket,
  websocketURI,
} from "@/utils/chat/agent";
import { safeJsonParse } from "@/utils/request";
import { CLEAR_ATTACHMENTS_EVENT } from "@/components/WorkspaceChat/ChatContainer/DnDWrapper";

/**
 * Global in-memory store for active chat streams (SSE and @agent WebSocket)
 * keyed by `${workspaceSlug}:${threadSlug || "default"}`.
 *
 * Keeping stream lifecycles here instead of inside ChatContainer allows users
 * to switch between threads/workspaces without aborting in-flight responses.
 * When the user returns to a thread that is still generating, ChatContainer
 * re-subscribes to the live session; if it already finished, WorkspaceChat
 * loads the persisted messages from the backend database.
 */

/** @type {Map<string, any>} */
const sessions = new Map();
/** @type {Set<() => void>} */
const activeStatusListeners = new Set();

export function getChatStreamKey(workspaceSlug, threadSlug = null) {
  if (!workspaceSlug) return null;
  return `${workspaceSlug}:${threadSlug || "default"}`;
}

function notifyActiveStatus() {
  for (const listener of activeStatusListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

function notifySession(session) {
  const snapshot = {
    chatHistory: session.chatHistory,
    loadingResponse: session.loadingResponse,
    socketId: session.socketId,
    websocket: session.websocket,
  };
  for (const listener of session.listeners) {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  }
}

function cleanupIfIdle(chatKey) {
  const session = sessions.get(chatKey);
  if (!session) return;
  if (!session.loadingResponse && !session.websocket && !session.socketId) {
    sessions.delete(chatKey);
    notifyActiveStatus();
  }
}

export function getBackgroundSession(chatKey) {
  if (!chatKey) return null;
  return sessions.get(chatKey) || null;
}

export function isChatStreamActive(workspaceSlug, threadSlug = null) {
  const key = getChatStreamKey(workspaceSlug, threadSlug);
  if (!key) return false;
  const session = sessions.get(key);
  return Boolean(session && (session.loadingResponse || session.websocket));
}

export function subscribeActiveStreams(listener) {
  activeStatusListeners.add(listener);
  return () => {
    activeStatusListeners.delete(listener);
  };
}

export function subscribeToSession(chatKey, listener) {
  const session = sessions.get(chatKey);
  if (!session) return () => {};
  session.listeners.add(listener);
  return () => {
    session.listeners.delete(listener);
  };
}

export function unsubscribeFromSession(chatKey, listener) {
  const session = sessions.get(chatKey);
  if (!session) return;
  session.listeners.delete(listener);
}

function ensureSession(chatKey, initialHistory = []) {
  let session = sessions.get(chatKey);
  if (!session) {
    session = {
      chatKey,
      chatHistory: [...initialHistory],
      loadingResponse: true,
      socketId: null,
      websocket: null,
      onAbortSocket: null,
      listeners: new Set(),
    };
    sessions.set(chatKey, session);
    notifyActiveStatus();
  } else {
    session.chatHistory = [...initialHistory];
    session.loadingResponse = true;
    notifyActiveStatus();
  }
  return session;
}

/**
 * Start an SSE stream in the background store for a workspace/thread.
 */
export async function startBackgroundStream({
  workspaceSlug,
  threadSlug = null,
  prompt,
  initialHistory = [],
  attachments = [],
  reasoningEffort = null,
  onAttachListener = null,
}) {
  const chatKey = getChatStreamKey(workspaceSlug, threadSlug);
  if (!chatKey) return;

  const session = ensureSession(chatKey, initialHistory);
  if (onAttachListener) session.listeners.add(onAttachListener);

  const remHistory =
    session.chatHistory.length > 0
      ? session.chatHistory.slice(0, -1)
      : [];
  const workingHistory = [...session.chatHistory];

  const setSessionLoading = (nextLoading) => {
    session.loadingResponse = Boolean(nextLoading);
    notifySession(session);
    if (!session.loadingResponse) {
      cleanupIfIdle(chatKey);
    }
  };

  const setSessionHistory = (updater) => {
    session.chatHistory =
      typeof updater === "function" ? updater(session.chatHistory) : updater;
    notifySession(session);
  };

  const setSessionSocketId = (nextSocketId) => {
    session.socketId = nextSocketId;
    notifySession(session);
    if (nextSocketId) {
      startBackgroundAgentSocket({ chatKey, socketId: nextSocketId });
    }
  };

  notifySession(session);

  await Workspace.multiplexStream({
    workspaceSlug,
    threadSlug,
    prompt,
    chatHandler: (chatResult) =>
      handleChat(
        chatResult,
        setSessionLoading,
        setSessionHistory,
        remHistory,
        workingHistory,
        setSessionSocketId
      ),
    attachments,
    reasoningEffort,
  });
}

/**
 * Open and manage an @agent WebSocket session in the background store so it
 * survives thread/workspace navigation.
 */
export function startBackgroundAgentSocket({ chatKey, socketId }) {
  const session = sessions.get(chatKey);
  if (!session || !socketId || session.websocket) return;

  const removeAbortListener = () => {
    if (!session.onAbortSocket) return;
    window.removeEventListener(ABORT_STREAM_EVENT, session.onAbortSocket);
    session.onAbortSocket = null;
  };

  const setSessionHistory = (updater) => {
    session.chatHistory =
      typeof updater === "function" ? updater(session.chatHistory) : updater;
    notifySession(session);
  };

  try {
    const socket = new WebSocket(
      `${websocketURI()}/api/agent-invocation/${socketId}`
    );
    socket.supportsAgentStreaming = false;

    session.onAbortSocket = (event) => {
      const targetKey = event?.detail?.chatKey;
      if (targetKey && targetKey !== chatKey) return;
      setAgentSessionActive(false);
      setAgentSessionSocket(null);
      window.dispatchEvent(new CustomEvent(AGENT_SESSION_END));
      socket.close();
    };
    window.addEventListener(ABORT_STREAM_EVENT, session.onAbortSocket);

    socket.addEventListener("message", (event) => {
      try {
        const data = safeJsonParse(event.data, null);
        const loadingState = agentEventLoadingState(data);
        if (loadingState !== null) {
          session.loadingResponse = loadingState;
          notifySession(session);
        }
        handleSocketResponse(socket, event, setSessionHistory);
      } catch {
        console.error("Failed to parse data");
        setAgentSessionActive(false);
        window.dispatchEvent(new CustomEvent(AGENT_SESSION_END));
        session.loadingResponse = false;
        notifySession(session);
        socket.close();
      }
    });

    socket.addEventListener("close", () => {
      removeAbortListener();
      setAgentSessionActive(false);
      setAgentSessionSocket(null);
      window.dispatchEvent(new CustomEvent(AGENT_SESSION_END));
      session.chatHistory = session.chatHistory.filter((msg) => !!msg.content);
      session.loadingResponse = false;
      session.websocket = null;
      session.socketId = null;
      notifySession(session);
      cleanupIfIdle(chatKey);
    });

    session.websocket = socket;
    session.loadingResponse = true;
    setAgentSessionActive(true);
    setAgentSessionSocket(socket);
    window.dispatchEvent(new CustomEvent(AGENT_SESSION_START));
    window.dispatchEvent(new CustomEvent(CLEAR_ATTACHMENTS_EVENT));
    notifySession(session);
    notifyActiveStatus();
  } catch (e) {
    removeAbortListener();
    session.chatHistory = [
      ...session.chatHistory.filter((msg) => !!msg.content),
      {
        uuid: v4(),
        type: "abort",
        content: e.message,
        role: "assistant",
        sources: [],
        closed: true,
        error: e.message,
        animate: false,
        pending: false,
      },
    ];
    session.loadingResponse = false;
    session.websocket = null;
    session.socketId = null;
    notifySession(session);
    cleanupIfIdle(chatKey);
  }
}

/**
 * Update a background session's history when sending follow-up feedback to an
 * active @agent WebSocket.
 */
export function updateBackgroundSessionHistory(chatKey, nextHistory, nextLoading = true) {
  const session = sessions.get(chatKey);
  if (!session) return;
  session.chatHistory = [...nextHistory];
  session.loadingResponse = nextLoading;
  notifySession(session);
}
