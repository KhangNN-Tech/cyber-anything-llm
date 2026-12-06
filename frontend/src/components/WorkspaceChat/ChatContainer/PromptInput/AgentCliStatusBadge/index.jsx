import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Tooltip } from "react-tooltip";
import Workspace from "@/models/workspace";
import { SAVE_LLM_SELECTOR_EVENT } from "../LLMSelector/action";

const POLL_INTERVAL_MS = 1500;
const MAX_POLL_ATTEMPTS = 35;

/**
 * Displays live readiness of the workspace's AI Agent CLI session
 * and automatically pre-warms it upon entering a conversation.
 */
export default function AgentCliStatusBadge({ workspaceSlug = null }) {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const slug = workspaceSlug ?? params.slug ?? null;
  const isVietnamese = String(i18n.language || "")
    .toLowerCase()
    .startsWith("vn");

  const [readiness, setReadiness] = useState(null);
  const mountedRef = useRef(true);
  const activeSlugRef = useRef(slug);
  activeSlugRef.current = slug;
  const pollTimerRef = useRef(null);
  const warmingInFlightRef = useRef(false);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const schedulePoll = useCallback(
    (targetSlug, attempt = 0) => {
      clearPollTimer();
      if (!targetSlug || attempt >= MAX_POLL_ATTEMPTS) return;
      pollTimerRef.current = setTimeout(async () => {
        const res = await Workspace.agentCliStatus(targetSlug);
        if (!mountedRef.current || activeSlugRef.current !== targetSlug) return;
        if (!res?.active) {
          setReadiness(null);
          return;
        }
        setReadiness(res);
        if (res.status === "warming") {
          schedulePoll(targetSlug, attempt + 1);
        }
      }, POLL_INTERVAL_MS);
    },
    [clearPollTimer]
  );

  const triggerWarmUp = useCallback(
    async (targetSlug = activeSlugRef.current) => {
      if (!targetSlug || warmingInFlightRef.current) return;
      warmingInFlightRef.current = true;
      clearPollTimer();
      setReadiness((prev) => ({
        ...(prev || {}),
        active: true,
        status: "warming",
        warming: true,
        warm: false,
        error: null,
      }));
      try {
        const res = await Workspace.warmUpAgentCli(targetSlug);
        if (!mountedRef.current || activeSlugRef.current !== targetSlug) return;
        if (!res?.active) {
          setReadiness(null);
          return;
        }
        setReadiness(res);
        if (res.status === "warming") {
          schedulePoll(targetSlug, 0);
        }
      } finally {
        warmingInFlightRef.current = false;
      }
    },
    [clearPollTimer, schedulePoll]
  );

  const checkAndWarm = useCallback(async () => {
    const targetSlug = activeSlugRef.current;
    if (!targetSlug) {
      setReadiness(null);
      return;
    }
    clearPollTimer();
    const res = await Workspace.agentCliStatus(targetSlug);
    if (!mountedRef.current || activeSlugRef.current !== targetSlug) return;
    if (!res?.active) {
      setReadiness(null);
      return;
    }
    setReadiness(res);
    if (res.status === "idle") {
      await triggerWarmUp(targetSlug);
    } else if (res.status === "warming") {
      schedulePoll(targetSlug, 0);
    }
  }, [clearPollTimer, schedulePoll, triggerWarmUp]);

  useEffect(() => {
    mountedRef.current = true;
    checkAndWarm();
    window.addEventListener(SAVE_LLM_SELECTOR_EVENT, checkAndWarm);
    return () => {
      mountedRef.current = false;
      clearPollTimer();
      window.removeEventListener(SAVE_LLM_SELECTOR_EVENT, checkAndWarm);
    };
  }, [slug, checkAndWarm, clearPollTimer]);

  if (!readiness?.active) return null;

  const status = readiness.status || "idle";
  const dotClass =
    status === "ready"
      ? "bg-emerald-400"
      : status === "warming"
        ? "bg-amber-400 animate-pulse"
        : status === "offline" || status === "error"
          ? "bg-red-400"
          : "bg-zinc-400";

  const label =
    status === "ready"
      ? t("llm.providers.agent_cli.status_ready", {
          defaultValue: isVietnamese ? "AI Sẵn sàng" : "AI Ready",
        })
      : status === "warming"
        ? t("llm.providers.agent_cli.status_warming", {
            defaultValue: isVietnamese
              ? "Đang khởi động AI..."
              : "Starting AI...",
          })
        : status === "offline"
          ? t("llm.providers.agent_cli.status_offline", {
              defaultValue: "AI Offline",
            })
          : status === "error"
            ? t("llm.providers.agent_cli.status_error", {
                defaultValue: isVietnamese ? "AI Lỗi" : "AI Error",
              })
            : t("llm.providers.agent_cli.status_idle", {
                defaultValue: isVietnamese ? "AI Đang chờ" : "AI Idle",
              });

  const cliLabel = readiness.cliType ? readiness.cliType.toUpperCase() : "CLI";
  const modelSuffix = readiness.model ? ` (${readiness.model})` : "";
  const tooltipText =
    readiness.error ||
    (status === "ready"
      ? `${cliLabel}${modelSuffix} — ${
          isVietnamese
            ? "Đã khởi tạo và sẵn sàng trả lời"
            : "Initialized and ready"
        }`
      : status === "warming"
        ? `${cliLabel}${modelSuffix} — ${
            isVietnamese
              ? "Đang khởi tạo phiên CLI..."
              : "Initializing CLI session..."
          }`
        : `${cliLabel}${modelSuffix} — ${
            isVietnamese ? "Bấm để khởi động lại" : "Click to initialize"
          }`);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (status !== "warming") triggerWarmUp(slug);
        }}
        data-tooltip-id="agent-cli-readiness"
        data-tooltip-content={tooltipText}
        aria-label={label}
        className={`border-none cursor-pointer h-7 px-2.5 flex items-center gap-x-1.5 rounded-full text-xs font-medium transition-colors ${
          status === "error" || status === "offline"
            ? "bg-red-500/15 text-red-300 light:bg-red-100 light:text-red-700 hover:bg-red-500/25"
            : status === "warming"
              ? "bg-amber-500/15 text-amber-200 light:bg-amber-100 light:text-amber-800"
              : "bg-zinc-700/60 text-zinc-200 light:bg-slate-200/80 light:text-slate-700 hover:bg-zinc-700 light:hover:bg-slate-200"
        }`}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
        <span className="hidden sm:inline whitespace-nowrap">{label}</span>
      </button>
      <Tooltip
        id="agent-cli-readiness"
        place="top"
        delayShow={250}
        className="tooltip !text-xs z-99 max-w-[280px]"
      />
    </>
  );
}
