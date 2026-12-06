import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { isMobile } from "react-device-detect";
import { CaretDown } from "@phosphor-icons/react";
import { Tooltip } from "react-tooltip";
import useUser from "@/hooks/useUser";
import { useModal } from "@/hooks/useModal";
import LLMSelectorModal from "../PromptInput/LLMSelector/index";
import SetupProvider from "../PromptInput/LLMSelector/SetupProvider";
import {
  SAVE_LLM_SELECTOR_EVENT,
  PROVIDER_SETUP_EVENT,
  TOGGLE_LLM_SELECTOR_EVENT,
} from "../PromptInput/LLMSelector/action";
import Workspace from "@/models/workspace";
import System from "@/models/system";
import ModelRouterAPI from "@/models/modelRouter";

async function resolveModelName(workspace, systemSettings, t) {
  const effectiveProvider =
    workspace.chatProvider ?? systemSettings?.LLMProvider;

  if (effectiveProvider !== "anythingllm-router")
    return workspace.chatModel ?? systemSettings?.LLMModel ?? "";

  const routerId = workspace.router_id || systemSettings?.ModelRouterId;
  if (!routerId) return t("model-router.metrics.model-router-default");

  const { router } = await ModelRouterAPI.get(routerId);
  if (!router?.name) return t("model-router.metrics.model-router-default");

  return router.name;
}

async function fetchModelName(slug, setModelName, t) {
  if (!slug) return;
  const [workspace, systemSettings] = await Promise.all([
    Workspace.bySlug(slug),
    System.keys(),
  ]);
  setModelName(await resolveModelName(workspace, systemSettings, t));
}

export default function WorkspaceModelPicker({
  workspaceSlug = null,
  centered = false,
}) {
  const { t } = useTranslation();
  const { slug: urlSlug } = useParams();
  const slug = urlSlug ?? workspaceSlug;
  const { user } = useUser();
  const [showSelector, setShowSelector] = useState(false);
  const [modelName, setModelName] = useState("");
  const {
    isOpen: isSetupProviderOpen,
    openModal: openSetupProviderModal,
    closeModal: closeSetupProviderModal,
  } = useModal();
  const [config, setConfig] = useState({ settings: {}, provider: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [maxHeight, setMaxHeight] = useState(388);
  const popoverRef = useRef(null);

  // Fetch current model name for display
  useEffect(() => {
    fetchModelName(slug, setModelName, t);
  }, [slug]);

  // Toggle selector via keyboard shortcut (Cmd/Ctrl + Shift + L)
  useEffect(() => {
    function handleToggle() {
      setShowSelector((prev) => !prev);
    }
    window.addEventListener(TOGGLE_LLM_SELECTOR_EVENT, handleToggle);
    return () =>
      window.removeEventListener(TOGGLE_LLM_SELECTOR_EVENT, handleToggle);
  }, []);

  // Close selector on Escape
  useEffect(() => {
    if (!showSelector) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") setShowSelector(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSelector]);

  // Constrain popover height to available viewport space so it never clips
  useLayoutEffect(() => {
    if (!showSelector) return;
    const update = () => {
      const el = popoverRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const available = centered
        ? window.innerHeight - rect.top - 16
        : rect.bottom - 16;
      setMaxHeight(Math.max(200, Math.min(388, available)));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [showSelector, centered]);

  // Close selector and refresh model name when model is saved
  useEffect(() => {
    function handleSave() {
      setShowSelector(false);
      fetchModelName(slug, setModelName, t);
    }
    window.addEventListener(SAVE_LLM_SELECTOR_EVENT, handleSave);
    return () =>
      window.removeEventListener(SAVE_LLM_SELECTOR_EVENT, handleSave);
  }, [slug]);

  // Handle provider setup request
  useEffect(() => {
    function handleProviderSetup(e) {
      const { provider, settings } = e.detail;
      setConfig({ settings, provider });
      setTimeout(() => openSetupProviderModal(), 300);
    }
    window.addEventListener(PROVIDER_SETUP_EVENT, handleProviderSetup);
    return () =>
      window.removeEventListener(PROVIDER_SETUP_EVENT, handleProviderSetup);
  }, []);

  // This feature is disabled for multi-user instances where the user is not an admin
  if (!!user && user.role !== "admin") return null;
  if (!slug || isMobile) return null;

  // The menu is positioned against the prompt input's outer wrapper (not this
  // button) so the input's overflow-hidden container does not clip it.
  return (
    <>
      {showSelector && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowSelector(false)}
        />
      )}
      <div className="hidden md:block">
        <button
          type="button"
          onClick={() => setShowSelector((prev) => !prev)}
          data-tooltip-id="workspace-model-picker"
          data-tooltip-content={modelName || t("chat_window.select_model")}
          aria-label={t("chat_window.select_model")}
          className={`group border-none cursor-pointer h-8 px-2.5 flex items-center gap-x-1 rounded-full transition-all ${
            showSelector
              ? "bg-zinc-700 light:bg-slate-200"
              : "hover:bg-zinc-700 light:hover:bg-slate-200"
          }`}
        >
          <span
            className={`text-xs font-medium max-w-[160px] sm:max-w-[200px] truncate ${
              showSelector
                ? "text-white light:text-slate-800"
                : "text-zinc-300 light:text-slate-600 group-hover:text-white light:group-hover:text-slate-800"
            }`}
          >
            {modelName || t("chat_window.select_model")}
          </span>
          <CaretDown
            size={12}
            weight="bold"
            className={`pointer-events-none shrink-0 transition-transform ${
              showSelector
                ? "rotate-180 text-white light:text-slate-800"
                : "text-zinc-400 light:text-slate-500 group-hover:text-white light:group-hover:text-slate-800"
            }`}
          />
        </button>

        {!showSelector && (
          <Tooltip
            id="workspace-model-picker"
            place={centered ? "bottom" : "top"}
            delayShow={300}
            className="tooltip !text-xs z-99"
          />
        )}

        {showSelector && (
          <div
            ref={popoverRef}
            style={{ height: maxHeight }}
            className={`absolute right-0 z-50 w-[620px] max-w-full bg-zinc-800 light:bg-white border border-zinc-700 light:border-slate-300 rounded-xl shadow-lg overflow-hidden ${
              centered ? "top-full mt-2" : "bottom-full mb-2"
            }`}
          >
            <LLMSelectorModal
              key={refreshKey}
              workspaceSlug={slug}
              initialProvider={config.provider?.value}
              className="h-full"
            />
          </div>
        )}
      </div>

      <SetupProvider
        isOpen={isSetupProviderOpen}
        closeModal={closeSetupProviderModal}
        postSubmit={() => {
          closeSetupProviderModal();
          setRefreshKey((k) => k + 1);
        }}
        settings={config.settings}
        llmProvider={config.provider}
      />
    </>
  );
}
