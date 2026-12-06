import { memo, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import DOMPurify from "dompurify";
import {
  Brain,
  CaretDown,
  Check,
  CircleNotch,
  WarningCircle,
  Wrench,
} from "@phosphor-icons/react";
import AgentAnimation from "@/media/animations/agent-animation.webm";
import AgentStatic from "@/media/animations/agent-static.png";
import { renderThoughtMarkdown } from "@/utils/chat/markdown";
import { formatDuration } from "@/utils/numbers";
import {
  THOUGHT_REGEX_CLOSE,
  THOUGHT_REGEX_OPEN,
  stripThoughtTags,
  thoughtLabel,
  useThoughtExpansion,
} from "../ThoughtContainer";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from "../ChainOfThought";

/**
 * Format a raw tool identifier (e.g. "web-scraping" or "rag_memory")
 * into a clean readable title.
 * @param {string} rawName
 * @returns {string}
 */
function formatToolDisplayName(rawName = "") {
  const cleaned = String(rawName || "tool").trim();
  if (!cleaned) return "Tool";
  return cleaned
    .replace(/^[a-z0-9]+__/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Produce a short 1-line summary of tool arguments for the collapsed step row.
 * @param {unknown} args
 * @param {string|null} argumentsText
 * @returns {string|null}
 */
function summarizeToolArgs(args, argumentsText = null) {
  if (args && typeof args === "object" && !Array.isArray(args)) {
    const entries = Object.entries(args);
    if (entries.length === 0) return null;
    const summary = entries
      .slice(0, 2)
      .map(([key, val]) => {
        const str =
          typeof val === "string"
            ? val
            : (JSON.stringify(val) ?? String(val ?? ""));
        const compact = str.length > 48 ? `${str.slice(0, 48)}…` : str;
        return `${key}: ${compact}`;
      })
      .join(", ");
    return entries.length > 2 ? `${summary}, …` : summary;
  }
  if (typeof argumentsText === "string" && argumentsText.trim().length > 0) {
    const compact = argumentsText.trim();
    return compact.length > 64 ? `${compact.slice(0, 64)}…` : compact;
  }
  return null;
}

/**
 * Format arguments for the expanded detail panel.
 * @param {unknown} args
 * @param {string|null} argumentsText
 * @returns {string|null}
 */
function formatToolArgsFull(args, argumentsText = null) {
  if (args !== null && args !== undefined) {
    if (typeof args === "string") return args;
    try {
      const json = JSON.stringify(args, null, 2);
      if (json === "{}") return null;
      return json;
    } catch {
      return String(args);
    }
  }
  if (typeof argumentsText === "string" && argumentsText.trim().length > 0) {
    return argumentsText.trim();
  }
  return null;
}

/**
 * Derive total duration in seconds from server timestamps if available,
 * falling back to the client-side clock.
 * @param {Array} messages
 * @param {boolean} active
 * @param {{start: number, settledAt: number|null}|null} clock
 * @returns {number|null}
 */
function resolveChainDurationSeconds(messages, active, clock) {
  if (!active) {
    const starts = messages
      .map((m) => m?.startedAt)
      .filter((t) => typeof t === "number" && Number.isFinite(t));
    const ends = messages
      .map((m) => m?.endedAt)
      .filter((t) => typeof t === "number" && Number.isFinite(t));

    if (starts.length > 0 && ends.length > 0) {
      const spanMs = Math.max(...ends) - Math.min(...starts);
      if (spanMs > 0) return spanMs / 1000;
    }

    const totalMs = messages.reduce(
      (sum, m) => sum + (typeof m?.durationMs === "number" ? m.durationMs : 0),
      0
    );
    if (totalMs > 0) return totalMs / 1000;
  }

  if (clock?.settledAt && clock?.start) {
    const span = (clock.settledAt - clock.start) / 1000;
    return span > 0 ? span : null;
  }
  return null;
}

/**
 * One rolled-up activity chain. Every agent status update, tool call, and
 * model thought that happens before/between visible chat messages collapses into
 * a single expandable block right above the response so users can inspect what
 * the AI agent is thinking and using.
 *
 * @param {Object} props
 * @param {Array} props.messages - activity nodes, in arrival order
 * @param {boolean} props.isThinking - the agent run is live and this chain is last
 * @param {boolean} props.isLastGroup - this chain is the last compiled item
 */
export default function StatusResponse({
  messages = [],
  isThinking = false,
  isLastGroup = false,
}) {
  const { t } = useTranslation();
  const chainId = messages[0]?.uuid;
  const { expanded: persistedExpanded, setExpanded: setPersistedExpanded } =
    useThoughtExpansion(chainId);
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = chainId ? persistedExpanded : localExpanded;
  const setIsExpanded = chainId ? setPersistedExpanded : setLocalExpanded;

  const lastNode = messages[messages.length - 1];
  const lastIsThought = lastNode?.type === "thoughtChain";
  const thoughtStreaming =
    lastIsThought &&
    (!!lastNode.thinkingActive ||
      (!!lastNode.content?.match(THOUGHT_REGEX_OPEN) &&
        !lastNode.content?.match(THOUGHT_REGEX_CLOSE)));
  const thinkingActive = isLastGroup && isThinking && thoughtStreaming;

  const activeToolNode =
    isLastGroup && isThinking
      ? messages.findLast(
          (m) =>
            m.type === "toolCallInvocation" &&
            (m.status === "running" || m.status === "preparing")
        )
      : null;
  const workingActive = isThinking && !thinkingActive;
  const active = thinkingActive || workingActive;

  const clock = clockChain(messages, active);
  const settledAt = clock?.settledAt ?? null;
  const totalDuration = resolveChainDurationSeconds(messages, active, clock);

  const toolCount = useMemo(
    () => messages.filter((m) => m.type === "toolCallInvocation").length,
    [messages]
  );
  const hasStatusNodes = messages.some((m) => m.type !== "thoughtChain");

  const lastStatusNode = workingActive
    ? messages.findLast((m) => m.type === "statusResponse")
    : null;

  let headerLabel;
  if (thinkingActive) {
    headerLabel = t("chat_window.thought_in_progress");
  } else if (activeToolNode) {
    headerLabel = t("chat_window.using_tool", {
      tool: formatToolDisplayName(activeToolNode.toolName),
    });
  } else if (workingActive) {
    headerLabel =
      lastStatusNode?.content ?? t("chat_window.thought_in_progress");
  } else if (totalDuration && toolCount > 0) {
    headerLabel = t("chat_window.thought_for_with_tools", {
      duration: formatDuration(totalDuration),
      count: toolCount,
    });
  } else if (totalDuration) {
    headerLabel = thoughtLabel(false, totalDuration);
  } else if (toolCount > 0) {
    headerLabel = t("chat_window.used_tools", { count: toolCount });
  } else {
    headerLabel = t("chat_window.thoughts");
  }

  return (
    <ChainOfThought open={isExpanded} onOpenChange={setIsExpanded}>
      <ChainOfThoughtHeader
        icon={
          <ActivityIcon
            active={active}
            thinking={thinkingActive || !hasStatusNodes}
            hasStatusNodes={hasStatusNodes}
          />
        }
        pending={active}
        trailing={
          active && clock ? (
            <>
              · <ElapsedTime since={clock.start} />
            </>
          ) : null
        }
      >
        {headerLabel}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent>
        {messages.map((node, index) => {
          const isActiveStep = active && index === messages.length - 1;
          const start = node.startedAt ?? arrivalOf(node);
          const end =
            node.endedAt ?? arrivalOf(messages[index + 1]) ?? settledAt;
          const seconds =
            typeof node.durationMs === "number" && node.durationMs > 0
              ? node.durationMs / 1000
              : start && end && end > start
                ? (end - start) / 1000
                : null;

          if (node.type === "toolCallInvocation") {
            return (
              <ToolCallStep
                key={node.uuid || `tool-${index}`}
                node={node}
                isActive={
                  active &&
                  (node.status === "running" || node.status === "preparing")
                }
                seconds={seconds}
                start={start}
              />
            );
          }

          if (node.type === "thoughtChain") {
            return (
              <ChainOfThoughtStep
                key={node.uuid || `thought-${index}`}
                icon={Brain}
                status={isActiveStep ? "active" : "complete"}
                label={
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-400 light:text-slate-500">
                      <span>{t("chat_window.thinking_step")}</span>
                      {isActiveStep && start ? (
                        <span className="tabular-nums">
                          · <ElapsedTime since={start} />
                        </span>
                      ) : seconds ? (
                        <span className="tabular-nums">
                          · {formatDuration(seconds)}
                        </span>
                      ) : null}
                    </div>
                    <ThoughtNode content={node.content} />
                  </div>
                }
              />
            );
          }

          return (
            <ChainOfThoughtStep
              key={node.uuid || `activity-${index}`}
              status={isActiveStep ? "active" : "complete"}
              label={
                <span className="text-xs text-zinc-300 light:text-slate-600">
                  {node.content}
                </span>
              }
              description={
                isActiveStep && start ? (
                  <ElapsedTime since={start} />
                ) : seconds ? (
                  formatDuration(seconds)
                ) : undefined
              }
            />
          );
        })}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}

const RunningToolIcon = () => (
  <CircleNotch className="size-4 animate-spin text-sky-400 light:text-sky-600" />
);
const ErrorToolIcon = () => (
  <WarningCircle className="size-4 text-red-400 light:text-red-600" />
);
const CompleteToolIcon = () => (
  <Wrench className="size-4 text-emerald-400 light:text-emerald-600" />
);

const ToolCallStep = memo(function ToolCallStep({
  node,
  isActive,
  seconds,
  start,
}) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const formattedArgs = useMemo(
    () => formatToolArgsFull(node.arguments, node.argumentsText),
    [node.arguments, node.argumentsText]
  );
  const compactArgs = useMemo(
    () => summarizeToolArgs(node.arguments, node.argumentsText),
    [node.arguments, node.argumentsText]
  );
  const hasDetails = Boolean(formattedArgs || node.resultPreview || node.error);

  const isError = node.status === "error";
  const isRunning = isActive && !isError;
  const displayName = formatToolDisplayName(node.toolName);

  const StepIcon = isRunning
    ? RunningToolIcon
    : isError
      ? ErrorToolIcon
      : CompleteToolIcon;

  return (
    <ChainOfThoughtStep
      icon={StepIcon}
      status={isRunning ? "active" : "complete"}
      label={
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={!hasDetails}
            onClick={() => hasDetails && setDetailsOpen((prev) => !prev)}
            className={`border-none bg-transparent p-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-left w-full ${
              hasDetails ? "cursor-pointer group/tool" : "cursor-default"
            }`}
          >
            <span className="text-xs font-medium text-zinc-200 light:text-slate-800">
              {displayName}
            </span>
            {node.toolName && (
              <code className="text-[11px] px-1.5 py-0.5 rounded bg-white/5 light:bg-slate-200/70 text-zinc-400 light:text-slate-600 font-mono">
                {node.toolName}
              </code>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 light:text-slate-500 tabular-nums">
              {node.status === "preparing" ? (
                t("chat_window.tool_preparing")
              ) : isRunning ? (
                <>
                  {t("chat_window.tool_running")}
                  {start && (
                    <>
                      {" · "}
                      <ElapsedTime since={start} />
                    </>
                  )}
                </>
              ) : isError ? (
                <span className="text-red-400 light:text-red-600">
                  {t("chat_window.tool_failed")}
                </span>
              ) : (
                <>
                  <Check className="size-3 text-emerald-400 light:text-emerald-600" />
                  {seconds
                    ? formatDuration(seconds)
                    : t("chat_window.tool_done")}
                </>
              )}
            </span>
            {hasDetails && (
              <CaretDown
                className={`size-3 text-zinc-500 transition-transform duration-150 ml-auto ${
                  detailsOpen ? "rotate-180" : "rotate-0"
                }`}
              />
            )}
          </button>

          {!detailsOpen && compactArgs && (
            <div className="text-[11px] font-mono text-zinc-400 light:text-slate-500 truncate">
              {compactArgs}
            </div>
          )}

          {detailsOpen && hasDetails && (
            <div className="rounded-lg border border-white/10 light:border-slate-200 bg-black/30 light:bg-white p-2.5 space-y-2 text-xs">
              {formattedArgs && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 light:text-slate-500 mb-1">
                    {t("chat_window.tool_input")}
                  </div>
                  <pre className="m-0 p-2 rounded bg-zinc-900/80 light:bg-slate-100 text-[11px] font-mono text-zinc-200 light:text-slate-800 overflow-x-auto max-h-40 whitespace-pre-wrap break-all">
                    {formattedArgs}
                  </pre>
                </div>
              )}
              {node.resultPreview && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 light:text-slate-500 mb-1">
                    {t("chat_window.tool_output")}
                  </div>
                  <pre className="m-0 p-2 rounded bg-zinc-900/80 light:bg-slate-100 text-[11px] font-mono text-zinc-300 light:text-slate-700 overflow-x-auto max-h-44 whitespace-pre-wrap break-words">
                    {node.resultPreview}
                  </pre>
                </div>
              )}
              {node.error && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-red-400 light:text-red-600 mb-1">
                    {t("chat_window.tool_error")}
                  </div>
                  <pre className="m-0 p-2 rounded bg-red-950/40 light:bg-red-50 text-[11px] font-mono text-red-300 light:text-red-700 overflow-x-auto whitespace-pre-wrap break-words">
                    {node.error}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      }
    />
  );
});

/*
 * Client-side activity clock. Live chains without server timestamps get stamped
 * as nodes arrive so elapsed time ticks smoothly during streaming.
 */
const MAX_CLOCKED_NODES = 500;
const nodeClock = new Map();

function arrivalOf(node) {
  return node?.uuid ? (nodeClock.get(node.uuid)?.arrival ?? null) : null;
}

function clockChain(messages, active) {
  let chain = null;
  for (const m of messages) {
    const clocked = m.uuid ? nodeClock.get(m.uuid) : null;
    if (clocked && (!chain || clocked.chain.start < chain.start))
      chain = clocked.chain;
  }
  if (!chain && !active) return null;

  const now = Date.now();
  chain ??= { start: now, settledAt: null };
  let stamped = false;
  for (const m of messages) {
    if (!m.uuid) continue;
    const clocked = nodeClock.get(m.uuid);
    if (clocked) {
      clocked.chain = chain;
      continue;
    }
    nodeClock.set(m.uuid, { arrival: now, chain });
    stamped = true;
    if (nodeClock.size > MAX_CLOCKED_NODES)
      nodeClock.delete(nodeClock.keys().next().value);
  }

  if (active) chain.settledAt = null;
  else if (chain.settledAt === null || stamped) chain.settledAt = now;
  return chain;
}

function ElapsedTime({ since }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return seconds < 60 ? `${seconds}s` : formatDuration(seconds);
}

const ThoughtNode = memo(function ThoughtNode({ content }) {
  const html = useMemo(
    () => DOMPurify.sanitize(renderThoughtMarkdown(stripThoughtTags(content))),
    [content]
  );
  return (
    <div
      className="break-words text-xs leading-relaxed text-zinc-300 light:text-slate-600"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

function ActivityIcon({ active, thinking, hasStatusNodes }) {
  if (active && thinking) return <Brain className="size-4 flex-shrink-0" />;

  if (active)
    return (
      <video
        autoPlay
        loop
        muted
        playsInline
        className="w-4 h-4 flex-shrink-0 scale-[165%] light:invert light:opacity-50"
        aria-label="Agent is thinking..."
      >
        <source src={AgentAnimation} type="video/webm" />
      </video>
    );

  if (hasStatusNodes)
    return (
      <img
        src={AgentStatic}
        alt="Agent complete"
        className="w-4 h-4 flex-shrink-0 light:invert light:opacity-50"
      />
    );

  return <Brain className="size-4 flex-shrink-0" />;
}
