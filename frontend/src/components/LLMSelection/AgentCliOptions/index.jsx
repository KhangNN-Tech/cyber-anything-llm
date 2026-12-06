import React, { useEffect, useState, useCallback } from "react";
import System from "@/models/system";
import { CaretDown, CaretUp, ArrowsClockwise, Terminal } from "@phosphor-icons/react";

const CLI_AGENTS = [
  {
    id: "agy",
    name: "Antigravity CLI (agy)",
    description: "Persistent stream-json session with reasoning effort & model auto-discovery.",
    installHint: "Install Antigravity CLI and run `agy` in terminal to sign in.",
  },
  {
    id: "codex",
    name: "OpenAI Codex CLI (codex)",
    description: "Headless `codex exec --json` mode with read-only sandbox.",
    installHint: "Install `@openai/codex` and sign in via `codex login`.",
  },
];

const EFFORT_OPTIONS = [
  { value: "auto", label: "Auto (Model default)" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "XHigh" },
  { value: "max", label: "Max" },
];

export default function AgentCliOptions({ settings }) {
  const [cliType, setCliType] = useState(settings?.AgentCliType || "agy");
  const [cliPath, setCliPath] = useState(settings?.AgentCliPath || "");
  const [selectedModel, setSelectedModel] = useState(
    settings?.AgentCliModelPref || ""
  );
  const [effort, setEffort] = useState(settings?.AgentCliEffort || "auto");
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [detectedAgents, setDetectedAgents] = useState({});
  const [detecting, setDetecting] = useState(false);

  const [models, setModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelError, setModelError] = useState(null);

  const runDetection = useCallback(async (customPathOverride = null) => {
    setDetecting(true);
    try {
      const customPaths = {};
      if (customPathOverride) {
        customPaths[cliType] = customPathOverride;
      } else if (cliPath) {
        customPaths[cliType] = cliPath;
      }
      const { agents = [] } = await System.detectAgentClis(customPaths);
      const map = {};
      for (const agent of agents) {
        map[agent.id] = agent;
      }
      setDetectedAgents(map);
    } catch {
      // ignore detection error
    } finally {
      setDetecting(false);
    }
  }, [cliType, cliPath]);

  const fetchModels = useCallback(
    async (targetCliType = cliType, targetCliPath = cliPath) => {
      setLoadingModels(true);
      setModelError(null);
      try {
        const { models: fetched = [], error } = await System.customModels(
          "agent-cli",
          null,
          targetCliPath || null,
          20000,
          { cliType: targetCliType }
        );
        setModels(fetched);
        if (error) setModelError(error);
      } catch (e) {
        setModelError(e?.message || "Failed to load models from CLI.");
        setModels([]);
      } finally {
        setLoadingModels(false);
      }
    },
    [cliType, cliPath]
  );

  useEffect(() => {
    runDetection();
  }, [runDetection]);

  useEffect(() => {
    fetchModels(cliType, cliPath);
  }, [cliType, cliPath, fetchModels]);

  const activeDetection = detectedAgents[cliType];
  const activeAgentMeta =
    CLI_AGENTS.find((a) => a.id === cliType) || CLI_AGENTS[0];

  return (
    <div className="w-full flex flex-col gap-y-6">
      {/* Import / Select AI Agent CLI Cards */}
      <div className="flex flex-col gap-y-2">
        <div className="flex items-center justify-between">
          <label className="text-white text-sm font-semibold flex items-center gap-x-2">
            <Terminal className="w-4 h-4" />
            Import AI Agent CLI
          </label>
          <button
            type="button"
            onClick={() => {
              runDetection();
              fetchModels(cliType, cliPath);
            }}
            disabled={detecting}
            className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-x-1 disabled:opacity-50"
          >
            <ArrowsClockwise
              className={`w-3.5 h-3.5 ${detecting ? "animate-spin" : ""}`}
            />
            {detecting ? "Detecting..." : "Re-detect CLIs"}
          </button>
        </div>

        <input type="hidden" name="AgentCliType" value={cliType} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CLI_AGENTS.map((agent) => {
            const info = detectedAgents[agent.id];
            const isSelected = cliType === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => {
                  setCliType(agent.id);
                  if (info?.path && !cliPath) {
                    setCliPath("");
                  }
                }}
                className={`text-left p-3.5 rounded-lg border transition-all ${
                  isSelected
                    ? "border-primary-button bg-theme-settings-input-bg ring-1 ring-primary-button"
                    : "border-white/10 bg-theme-settings-input-bg/50 hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-x-2">
                  <span className="text-sm font-semibold text-white">
                    {agent.name}
                  </span>
                  {info ? (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        info.installed
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-red-500/20 text-red-300"
                      }`}
                    >
                      {info.installed
                        ? `Installed ${info.version ? `v${info.version}` : ""}`
                        : "Not found"}
                    </span>
                  ) : (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-white/60">
                      Checking...
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/60 mt-1.5">
                  {agent.description}
                </p>
                {info?.installed && info?.path && (
                  <p className="text-[11px] text-white/40 mt-1 font-mono truncate">
                    {info.path}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {activeDetection && !activeDetection.installed && (
          <p className="text-xs text-amber-300 mt-1">
            {activeAgentMeta.installHint}
          </p>
        )}
      </div>

      {/* Model & Reasoning Effort */}
      <div className="w-full flex items-start gap-[36px] flex-wrap">
        <div className="flex flex-col w-72">
          <div className="flex items-center justify-between mb-2">
            <label className="text-white text-sm font-semibold">
              Chat Model Selection
            </label>
            <button
              type="button"
              onClick={() => fetchModels(cliType, cliPath)}
              disabled={loadingModels}
              className="text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50"
            >
              {loadingModels ? "Loading..." : "Refresh"}
            </button>
          </div>

          {models.length > 0 ? (
            <select
              name="AgentCliModelPref"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="border-none bg-theme-settings-input-bg border-gray-500 text-white text-sm rounded-lg block w-full p-2.5"
            >
              <option value="">Default ({cliType} default model)</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              name="AgentCliModelPref"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              placeholder={`Leave blank for ${cliType} default`}
              autoComplete="off"
              className="border-none bg-theme-settings-input-bg text-white placeholder:text-theme-settings-input-placeholder text-sm rounded-lg focus:outline-primary-button active:outline-primary-button outline-none block w-full p-2.5"
            />
          )}

          {modelError && (
            <p className="text-xs text-amber-300 mt-1.5">{modelError}</p>
          )}
        </div>

        <div className="flex flex-col w-60">
          <label className="text-white text-sm font-semibold block mb-2">
            Reasoning Effort
          </label>
          <select
            name="AgentCliEffort"
            value={effort}
            onChange={(e) => setEffort(e.target.value)}
            className="border-none bg-theme-settings-input-bg border-gray-500 text-white text-sm rounded-lg block w-full p-2.5"
          >
            {EFFORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Advanced Settings */}
      <div className="flex justify-start">
        <button
          type="button"
          onClick={() => setAdvancedOpen(!advancedOpen)}
          className="border-none text-theme-text-primary hover:text-theme-text-secondary flex items-center text-sm"
        >
          {advancedOpen ? "Hide" : "Show"} advanced CLI settings
          {advancedOpen ? (
            <CaretUp className="w-4 h-4 ml-1" />
          ) : (
            <CaretDown className="w-4 h-4 ml-1" />
          )}
        </button>
      </div>

      <div hidden={!advancedOpen} className="w-full flex flex-wrap gap-[36px]">
        <div className="flex flex-col w-72">
          <label className="text-white text-sm font-semibold block mb-2">
            Custom CLI Binary Path (Optional)
          </label>
          <input
            type="text"
            name="AgentCliPath"
            value={cliPath}
            onChange={(e) => setCliPath(e.target.value)}
            placeholder={
              activeDetection?.path || `/usr/local/bin/${cliType}`
            }
            autoComplete="off"
            spellCheck={false}
            className="border-none bg-theme-settings-input-bg text-white placeholder:text-theme-settings-input-placeholder text-sm rounded-lg focus:outline-primary-button active:outline-primary-button outline-none block w-full p-2.5"
          />
          <p className="text-xs text-white/50 mt-1">
            Leave empty to auto-detect from PATH and standard install folders.
          </p>
        </div>

        <div className="flex flex-col w-48">
          <label className="text-white text-sm font-semibold block mb-2">
            Timeout (seconds)
          </label>
          <input
            type="number"
            name="AgentCliTimeoutSeconds"
            min={15}
            max={600}
            defaultValue={settings?.AgentCliTimeoutSeconds || 120}
            className="border-none bg-theme-settings-input-bg text-white placeholder:text-theme-settings-input-placeholder text-sm rounded-lg focus:outline-primary-button active:outline-primary-button outline-none block w-full p-2.5"
          />
        </div>

        <div className="flex flex-col w-48">
          <label className="text-white text-sm font-semibold block mb-2">
            Context Window Limit
          </label>
          <input
            type="number"
            name="AgentCliTokenLimit"
            min={4096}
            defaultValue={settings?.AgentCliTokenLimit || 128000}
            className="border-none bg-theme-settings-input-bg text-white placeholder:text-theme-settings-input-placeholder text-sm rounded-lg focus:outline-primary-button active:outline-primary-button outline-none block w-full p-2.5"
          />
        </div>
      </div>
    </div>
  );
}
