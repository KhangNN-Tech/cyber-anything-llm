import { useState, useEffect, useContext, useRef, useCallback } from "react";
import ChatHistory from "./ChatHistory";
import { CLEAR_ATTACHMENTS_EVENT, DndUploaderContext } from "./DnDWrapper";
import PromptInput, {
  PROMPT_INPUT_EVENT,
  PROMPT_INPUT_ID,
} from "./PromptInput";
import Workspace from "@/models/workspace";
import { isMobile } from "react-device-detect";
import { SidebarMobileHeader } from "../../Sidebar";
import { useNavigate } from "react-router-dom";

import DnDFileUploaderWrapper from "./DnDWrapper";
import SpeechRecognition, {
  useSpeechRecognition,
} from "react-speech-recognition";
import { ChatTooltips } from "./ChatTooltips";
import { MetricsProvider } from "./ChatHistory/HistoricalMessage/Actions/RenderMetrics";
import useChatContainerQuickScroll from "@/hooks/useChatContainerQuickScroll";
import { PENDING_HOME_MESSAGE } from "@/utils/constants";
import { clearPromptInputDraft } from "@/hooks/usePromptInputStorage";
import { getSessionReasoningEffort } from "@/utils/chat/reasoningEffort";
import { safeJsonParse } from "@/utils/request";
import useGreeting from "@/hooks/useGreeting";
import paths from "@/utils/paths";
import QuickActions from "@/components/lib/QuickActions";
import SuggestedMessages from "@/components/lib/SuggestedMessages";
import ChatSettingsMenu from "./ChatSettingsMenu";
import { ChatSidebarProvider } from "./ChatSidebar";
import SourcesSidebar from "./SourcesSidebar";
import MemoriesSidebar from "./MemoriesSidebar";
import KnowledgeMemorySidebar from "./KnowledgeMemorySidebar";
import ActiveGenerationGuard from "./ActiveGenerationGuard";
import {
  getBackgroundSession,
  getChatStreamKey,
  startBackgroundStream,
  subscribeToSession,
  unsubscribeFromSession,
  updateBackgroundSessionHistory,
} from "@/utils/chat/backgroundStreams";

export default function ChatContainer({
  workspace,
  threadSlug = null,
  knownHistory = [],
  paneId = null,
  isSplitPane = false,
  onSwitchThread = null,
  initialPendingMessage = null,
  onClearPendingMessage = null,
}) {
  const navigate = useNavigate();
  const greeting = useGreeting();
  const activeThreadSlug = threadSlug;
  const promptInputId = paneId
    ? `${PROMPT_INPUT_ID}-${paneId}`
    : PROMPT_INPUT_ID;
  const containerRef = useRef(null);
  const streamKey = getChatStreamKey(workspace?.slug, activeThreadSlug);
  const initialBgSession = getBackgroundSession(streamKey);

  const [loadingResponse, setLoadingResponse] = useState(
    initialBgSession ? initialBgSession.loadingResponse : false
  );
  const [chatHistory, setChatHistory] = useState(
    initialBgSession ? initialBgSession.chatHistory : knownHistory
  );
  const [socketId, setSocketId] = useState(
    initialBgSession ? initialBgSession.socketId : null
  );
  const [websocket, setWebsocket] = useState(
    initialBgSession ? initialBgSession.websocket : null
  );
  const { files, parseAttachments } = useContext(DndUploaderContext);
  const { chatHistoryRef } = useChatContainerQuickScroll();
  const pendingMessageChecked = useRef(false);
  const sessionListenerRef = useRef(null);
  const stableListenerRef = useRef(null);

  sessionListenerRef.current = (snapshot) => {
    setChatHistory(snapshot.chatHistory);
    setLoadingResponse(snapshot.loadingResponse);
    setSocketId(snapshot.socketId);
    setWebsocket(snapshot.websocket);
  };

  useEffect(() => {
    if (!streamKey) return;
    const listener = (snapshot) => sessionListenerRef.current?.(snapshot);
    stableListenerRef.current = listener;
    const existing = getBackgroundSession(streamKey);
    if (existing) {
      listener({
        chatHistory: existing.chatHistory,
        loadingResponse: existing.loadingResponse,
        socketId: existing.socketId,
        websocket: existing.websocket,
      });
    }
    const unsubscribe = subscribeToSession(streamKey, listener);
    return () => {
      unsubscribe();
      unsubscribeFromSession(streamKey, listener);
      if (stableListenerRef.current === listener) {
        stableListenerRef.current = null;
      }
    };
  }, [streamKey]);

  const isEmpty =
    chatHistory.length === 0 && !sessionStorage.getItem(PENDING_HOME_MESSAGE);

  /**
   * Keep chat history bottom-padding in sync with the prompt input's
   * actual rendered height so expanding input never covers messages.
   */
  useEffect(() => {
    if (isEmpty) return;
    const root = containerRef.current;
    const wrapper = root
      ? root.querySelector('[data-prompt-input-wrapper="true"]')
      : document.getElementById("prompt-input-wrapper");
    const chatEl = root
      ? root.querySelector("#chat-history")
      : document.getElementById("chat-history");
    if (!wrapper || !chatEl) return;

    const observer = new ResizeObserver(([entry]) => {
      const inputHeight =
        entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
      chatEl.style.paddingBottom = `${inputHeight}px`;
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [isEmpty]);

  const { listening, resetTranscript } = useSpeechRecognition({
    clearTranscriptOnListen: true,
  });

  /**
   * Emit an update to the state of the prompt input without directly
   * passing a prop in so that it does not re-render constantly.
   * @param {string} messageContent - The message content to set
   * @param {'replace' | 'append'} writeMode - Replace current text or append to existing text (default: replace)
   */
  function setMessageEmit(messageContent = "", writeMode = "replace") {
    window.dispatchEvent(
      new CustomEvent(PROMPT_INPUT_EVENT, {
        detail: { messageContent, writeMode, targetInputId: promptInputId },
      })
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const currentMessage = document.getElementById(promptInputId)?.value || "";
    if (!currentMessage) return false;

    // Clear the localStorage draft for this thread/workspace so that if the
    // PromptInput remounts (empty→chat transition), it won't restore stale text
    clearPromptInputDraft(activeThreadSlug ?? workspace.slug);

    // If we're on a bare workspace route (no thread) and no chats exist yet,
    // create a new thread and navigate to it — mimicking Home page behavior.
    if (!activeThreadSlug && chatHistory.length === 0) {
      const { thread } = await Workspace.threads.new(workspace.slug);
      if (thread) {
        if (isSplitPane && onSwitchThread) {
          onSwitchThread(workspace.slug, thread.slug, {
            message: currentMessage,
            attachments: parseAttachments(),
          });
          return;
        }
        sessionStorage.setItem(
          PENDING_HOME_MESSAGE,
          JSON.stringify({
            message: currentMessage,
            attachments: parseAttachments(),
          })
        );
        navigate(paths.workspace.thread(workspace.slug, thread.slug));
        return;
      }
    }

    const prevChatHistory = [
      ...chatHistory,
      {
        content: currentMessage,
        role: "user",
        attachments: parseAttachments(),
      },
      {
        content: "",
        role: "assistant",
        pending: true,
        userMessage: currentMessage,
        animate: true,
      },
    ];

    if (listening) {
      endSTTSession();
    }
    setChatHistory(prevChatHistory);
    setMessageEmit("");
    setLoadingResponse(true);
  };

  function endSTTSession() {
    SpeechRecognition.stopListening();
    resetTranscript();
  }

  const sendCommandRef = useRef(null);

  /**
   * Send a command to the LLM prompt input.
   * @param {Object} options - Arguments to send to the LLM
   * @param {string} options.text - The text to send to the LLM
   * @param {boolean} options.autoSubmit - Determines if the text should be sent immediately or if it should be added to the message state (default: false)
   * @param {Object[]} options.history - The history of the chat prior to this message for overriding the current chat history
   * @param {Object[import("./DnDWrapper").Attachment]} options.attachments - The attachments to send to the LLM for this message
   * @param {'replace' | 'append' | 'prepend'} options.writeMode - Replace current text or append to existing text (default: replace)
   * @returns {void}
   */
  const sendCommand = async ({
    text = "",
    autoSubmit = false,
    history = [],
    attachments = [],
    writeMode = "replace",
  } = {}) => {
    // If we are not auto-submitting, we can just emit the text to the prompt input.
    if (!autoSubmit) {
      setMessageEmit(text, writeMode);
      return;
    }

    if (writeMode === "prepend") {
      const currentText = document.getElementById(promptInputId)?.value ?? "";
      text = currentText + " " + text;
    }

    // If we are auto-submitting in append mode
    // than we need to update text with whatever is in the prompt input + the text we are sending.
    // @note: `message` will not work here since it is not updated yet.
    // If text is still empty, after this, then we should just return.
    if (writeMode === "append") {
      const currentText = document.getElementById(promptInputId)?.value ?? "";
      text = currentText + text;
    }

    if (!text || text === "") return false;

    // If on a bare workspace route with no thread and no chat yet, create a
    // virtual thread and navigate — same as handleSubmit does.
    if (!activeThreadSlug && chatHistory.length === 0 && history.length === 0) {
      const { thread } = await Workspace.threads.new(workspace.slug);
      if (thread) {
        if (isSplitPane && onSwitchThread) {
          onSwitchThread(workspace.slug, thread.slug, {
            message: text,
            attachments,
          });
          return;
        }
        sessionStorage.setItem(
          PENDING_HOME_MESSAGE,
          JSON.stringify({ message: text, attachments })
        );
        navigate(paths.workspace.thread(workspace.slug, thread.slug));
        return;
      }
    }

    // Clear the localStorage draft so that if the PromptInput remounts
    // (e.g. /reset causing empty→chat or chat→empty transitions),
    // it won't restore stale text.
    clearPromptInputDraft(activeThreadSlug ?? workspace.slug);

    // If we are auto-submitting
    // Then we can replace the current text since this is not accumulating.
    let prevChatHistory;
    if (history.length > 0) {
      // use pre-determined history chain.
      prevChatHistory = [
        ...history,
        {
          content: "",
          role: "assistant",
          pending: true,
          userMessage: text,
          attachments,
          animate: true,
        },
      ];
    } else {
      prevChatHistory = [
        ...chatHistory,
        {
          content: text,
          role: "user",
          attachments,
        },
        {
          content: "",
          role: "assistant",
          pending: true,
          userMessage: text,
          attachments,
          animate: true,
        },
      ];
    }

    setChatHistory(prevChatHistory);
    setMessageEmit("");
    setLoadingResponse(true);
  };

  sendCommandRef.current = sendCommand;
  const chatHistoryRef2 = useRef(chatHistory);
  chatHistoryRef2.current = chatHistory;

  const regenerateAssistantMessage = useCallback(
    (chatId) => {
      // Drop the whole previous response, not just the reply - agent status
      // updates sit between the prompt and the reply, and leaving them would
      // fold the old run's activity (and its timing) into the new one.
      const history = chatHistoryRef2.current;
      const lastUserIdx = history.findLastIndex((msg) => msg.role === "user");
      const filteredHistory = history.slice(0, lastUserIdx + 1);
      const lastUserMessage = history[lastUserIdx];
      Workspace.deleteChats(workspace.slug, [chatId])
        .then(() =>
          sendCommandRef.current({
            text: lastUserMessage.content,
            autoSubmit: true,
            history: filteredHistory,
            attachments: lastUserMessage?.attachments,
          })
        )
        .catch((e) => console.error(e));
    },
    [workspace.slug]
  );

  useEffect(() => {
    if (!workspace?.slug) return;
    if (isSplitPane) {
      if (!initialPendingMessage?.message) return;
      const pending = initialPendingMessage;
      onClearPendingMessage?.();
      setTimeout(() => {
        sendCommand({
          text: pending.message,
          attachments: pending.attachments || [],
          autoSubmit: true,
        });
      }, 50);
      return;
    }

    if (pendingMessageChecked.current) return;
    pendingMessageChecked.current = true;

    const pending = safeJsonParse(sessionStorage.getItem(PENDING_HOME_MESSAGE));
    if (pending?.message) {
      setTimeout(() => {
        sessionStorage.removeItem(PENDING_HOME_MESSAGE);
        sendCommand({
          text: pending.message,
          attachments: pending.attachments || [],
          autoSubmit: true,
        });
      }, 100);
    }
  }, [workspace?.slug, activeThreadSlug, initialPendingMessage, isSplitPane]);

  useEffect(() => {
    async function fetchReply() {
      const promptMessage =
        chatHistory.length > 0 ? chatHistory[chatHistory.length - 1] : null;

      // Override hook for new messages to now go to agents until the connection closes
      if (!!websocket) {
        if (!promptMessage || !promptMessage?.userMessage) return false;

        // Session start re-triggers this effect while the socket is still CONNECTING.
        if (websocket.readyState !== WebSocket.OPEN) return;

        const attachments = promptMessage?.attachments ?? parseAttachments();
        window.dispatchEvent(new CustomEvent(CLEAR_ATTACHMENTS_EVENT));
        updateBackgroundSessionHistory(streamKey, chatHistory, true);
        websocket.send(
          JSON.stringify({
            type: "awaitingFeedback",
            feedback: promptMessage?.userMessage,
            attachments,
            reasoningEffort: getSessionReasoningEffort(
              workspace.slug,
              activeThreadSlug
            ),
          })
        );

        // /reset during an active agent session should end the session AND
        // clear the chat in a single action. The send above triggers the
        // server to abort the agent and close the socket; fall through to the
        // /reset flow below which resets memory + clears chat history.
        if (promptMessage.userMessage.trim() !== "/reset") return;
      }

      // If this thread already has an active background stream running,
      // don't start a duplicate request when re-mounting or re-rendering.
      if (getBackgroundSession(streamKey)?.loadingResponse) return;

      if (!promptMessage || !promptMessage?.userMessage) return false;

      // If running and edit or regeneration, this history will already have attachments
      // so no need to parse the current state.
      const attachments = promptMessage?.attachments ?? parseAttachments();
      window.dispatchEvent(new CustomEvent(CLEAR_ATTACHMENTS_EVENT));

      await startBackgroundStream({
        workspaceSlug: workspace.slug,
        threadSlug: activeThreadSlug,
        prompt: promptMessage.userMessage,
        initialHistory: chatHistory,
        attachments,
        reasoningEffort: getSessionReasoningEffort(
          workspace.slug,
          activeThreadSlug
        ),
        onAttachListener: stableListenerRef.current,
      });
      return;
    }
    loadingResponse === true && fetchReply();
  }, [loadingResponse, chatHistory, workspace]);

  if (isEmpty) {
    return (
      <ChatSidebarProvider isSplitPane={isSplitPane}>
        <div
          ref={containerRef}
          style={{
            height: isSplitPane
              ? "100%"
              : isMobile
                ? "100%"
                : "calc(100% - 32px)",
          }}
          className={`relative flex flex-1 min-w-0 h-full z-[2] ${
            isSplitPane ? "" : "md:ml-[2px] md:mr-[16px] md:my-[16px]"
          }`}
        >
          <div className="flex-1 min-w-0 relative md:rounded-[16px] bg-zinc-900 light:bg-white w-full h-full overflow-hidden border-none light:border-solid light:border light:border-theme-modal-border">
            <ChatSettingsMenu
              history={chatHistory}
              workspace={workspace}
              threadSlug={activeThreadSlug}
              isSplitPane={isSplitPane}
            />
            {isMobile && <SidebarMobileHeader />}
            <DnDFileUploaderWrapper>
              <div className="flex flex-col h-full w-full items-center justify-center">
                <div className="flex flex-col items-center w-full max-w-[750px]">
                  <h1 className="text-white text-2xl md:text-[32px] md:leading-10 mb-11 text-center">
                    {greeting}
                  </h1>
                  <PromptInput
                    workspace={workspace}
                    workspaceSlug={workspace?.slug}
                    threadSlug={activeThreadSlug}
                    promptInputId={promptInputId}
                    submit={handleSubmit}
                    isStreaming={loadingResponse}
                    sendCommand={sendCommand}
                    attachments={files}
                    centered={true}
                  />
                  <QuickActions
                    hasAvailableWorkspace={!!workspace}
                    onCreateAgent={() => navigate(paths.settings.agentSkills())}
                    onEditWorkspace={() =>
                      navigate(
                        paths.workspace.settings.generalAppearance(
                          workspace.slug
                        )
                      )
                    }
                    onUploadDocument={() =>
                      document.getElementById("dnd-chat-file-uploader")?.click()
                    }
                  />
                </div>
                <SuggestedMessages
                  suggestedMessages={workspace?.suggestedMessages}
                  sendCommand={sendCommand}
                />
              </div>
            </DnDFileUploaderWrapper>
            <ChatTooltips />
          </div>
          <MemoriesSidebar workspace={workspace} />
          <KnowledgeMemorySidebar workspace={workspace} />
        </div>
      </ChatSidebarProvider>
    );
  }

  return (
    <ChatSidebarProvider isSplitPane={isSplitPane}>
      <ActiveGenerationGuard isGenerating={loadingResponse} />
      <div
        ref={containerRef}
        style={{
          height: isSplitPane
            ? "100%"
            : isMobile
              ? "100%"
              : "calc(100% - 32px)",
        }}
        className={`relative flex flex-1 min-w-0 h-full z-[2] ${
          isSplitPane ? "" : "md:ml-[2px] md:mr-[16px] md:my-[16px]"
        }`}
      >
        <div className="flex-1 min-w-0 relative flex flex-col md:rounded-[16px] bg-zinc-900 light:bg-white text-white light:text-slate-900 h-full overflow-hidden border-none light:border-solid light:border light:border-theme-modal-border">
          {isMobile && <SidebarMobileHeader />}
          <div className="flex items-center justify-end px-4 pt-3 pb-1 flex-shrink-0 relative z-30">
            <ChatSettingsMenu
              history={chatHistory}
              workspace={workspace}
              threadSlug={activeThreadSlug}
              inline={true}
              isSplitPane={isSplitPane}
            />
          </div>
          <div className="flex-1 min-h-0 flex flex-col relative">
            <DnDFileUploaderWrapper>
              <div className="flex flex-col h-full w-full pb-20 md:pb-0">
                <div className="contents">
                  <MetricsProvider>
                    <ChatHistory
                      ref={chatHistoryRef}
                      history={chatHistory}
                      workspace={workspace}
                      sendCommand={sendCommand}
                      updateHistory={setChatHistory}
                      regenerateAssistantMessage={regenerateAssistantMessage}
                      websocket={websocket}
                    />
                  </MetricsProvider>
                  <PromptInput
                    workspace={workspace}
                    workspaceSlug={workspace?.slug}
                    threadSlug={activeThreadSlug}
                    promptInputId={promptInputId}
                    submit={handleSubmit}
                    isStreaming={loadingResponse}
                    sendCommand={sendCommand}
                    attachments={files}
                    centered={false}
                  />
                </div>
              </div>
            </DnDFileUploaderWrapper>
          </div>
          <ChatTooltips />
        </div>
        <SourcesSidebar />
        <MemoriesSidebar workspace={workspace} />
        <KnowledgeMemorySidebar workspace={workspace} />
      </div>
    </ChatSidebarProvider>
  );
}
