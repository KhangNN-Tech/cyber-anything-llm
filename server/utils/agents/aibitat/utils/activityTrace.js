const { v4 } = require("uuid");

const MAX_TRACE_STEPS = 200;
const MAX_ARG_STRING_LEN = 400;
const MAX_RESULT_PREVIEW_LEN = 600;
const DATA_IMAGE_URI_REGEX = /data:image\/[^;"'\s]+;base64,[A-Za-z0-9+/=]+/gi;

/**
 * Strip embedded base64 image payloads and cap long strings so persisted
 * activity traces remain compact in the database.
 * @param {string} value
 * @param {number} maxLen
 * @returns {string}
 */
function truncateTraceString(value, maxLen = MAX_ARG_STRING_LEN) {
  const cleaned = String(value).replace(DATA_IMAGE_URI_REGEX, "[image data]");
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen)}…`;
}

/**
 * Recursively sanitize tool arguments for safe live transport and persistence.
 * @param {unknown} value
 * @param {number} [depth=0]
 * @returns {unknown}
 */
function sanitizeToolArgs(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return truncateTraceString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (depth >= 4) return "[nested]";

  if (Array.isArray(value)) {
    const sliced = value
      .slice(0, 20)
      .map((item) => sanitizeToolArgs(item, depth + 1));
    if (value.length > 20) sliced.push(`…(+${value.length - 20} more)`);
    return sliced;
  }

  if (typeof value === "object") {
    const entries = Object.entries(value).slice(0, 30);
    const out = {};
    for (const [k, v] of entries) {
      out[k] = sanitizeToolArgs(v, depth + 1);
    }
    if (Object.keys(value).length > 30) {
      out.__truncatedKeys = Object.keys(value).length - 30;
    }
    return out;
  }

  return String(value);
}

/**
 * Format a compact, safe preview of a tool's return value.
 * @param {unknown} result
 * @returns {string|null}
 */
function formatToolResultPreview(result) {
  if (result === null || result === undefined) return null;
  let text;
  if (typeof result === "string") {
    text = result;
  } else {
    try {
      text = JSON.stringify(result, null, 2);
    } catch {
      text = String(result);
    }
  }
  const trimmed = text.trim();
  if (!trimmed) return null;
  return truncateTraceString(trimmed, MAX_RESULT_PREVIEW_LEN);
}

const THOUGHT_OPEN_REGEX =
  /<(?:thought|thinking|think|thought_chain)\s*(?:[^>]*?)?>/gi;
const THOUGHT_CLOSE_REGEX =
  /<\/(?:thought|thinking|think|thought_chain)\s*(?:[^>]*?)?>/gi;
const THOUGHT_BLOCK_REGEX =
  /<(thought|thinking|think|thought_chain)\s*(?:[^>]*?)?>([\s\S]*?)<\/\1\s*(?:[^>]*?)?>/gi;

/**
 * Strip wrapping <think>/<thought> tags from a reasoning string.
 * @param {string} content
 * @returns {string}
 */
function stripThoughtWrapperTags(content = "") {
  return String(content || "")
    .replace(THOUGHT_OPEN_REGEX, "")
    .replace(THOUGHT_CLOSE_REGEX, "")
    .trim();
}

/**
 * Extract reasoning content from either an explicit `reasoningText` field or
 * embedded `<think>...</think>` blocks inside `textResponse`.
 * @param {{ reasoningText?: string, textResponse?: string }} completion
 * @returns {string}
 */
function extractTurnReasoning(completion = {}) {
  if (
    typeof completion?.reasoningText === "string" &&
    completion.reasoningText.trim().length > 0
  ) {
    return stripThoughtWrapperTags(completion.reasoningText);
  }

  if (typeof completion?.textResponse !== "string") return "";
  const matches = [];
  let match;
  THOUGHT_BLOCK_REGEX.lastIndex = 0;
  while ((match = THOUGHT_BLOCK_REGEX.exec(completion.textResponse)) !== null) {
    const inner = stripThoughtWrapperTags(match[2]);
    if (inner) matches.push(inner);
  }
  return matches.join("\n\n").trim();
}

/**
 * Records chronological thinking, tool call, and status steps for a single
 * agent execution run so they can be persisted alongside the saved chat reply.
 */
class ActivityTraceRecorder {
  constructor() {
    this.steps = [];
    this.startedAt = null;
  }

  reset() {
    this.steps = [];
    this.startedAt = Date.now();
  }

  clear() {
    this.steps = [];
    this.startedAt = null;
  }

  addThought({ id = null, content = "", startedAt = null, endedAt = null }) {
    const cleaned = stripThoughtWrapperTags(content);
    if (!cleaned) return null;

    const end = endedAt ?? Date.now();
    const start = startedAt ?? end;
    const durationMs = Math.max(0, end - start);
    const stepId = id || v4();

    const existing = this.steps.find((s) => s.id === stepId);
    if (existing) {
      existing.content = cleaned;
      existing.endedAt = end;
      existing.durationMs = durationMs;
      existing.status = "complete";
      return existing;
    }

    if (this.steps.length >= MAX_TRACE_STEPS) return null;
    const entry = {
      id: stepId,
      kind: "thought",
      content: cleaned,
      status: "complete",
      startedAt: start,
      endedAt: end,
      durationMs,
    };
    this.steps.push(entry);
    return entry;
  }

  addStatus({ id = null, content = "" }) {
    const trimmed = String(content || "").trim();
    if (!trimmed) return null;
    if (this.steps.length >= MAX_TRACE_STEPS) return null;

    const now = Date.now();
    const entry = {
      id: id || v4(),
      kind: "status",
      content: truncateTraceString(trimmed, 400),
      status: "complete",
      startedAt: now,
      endedAt: now,
      durationMs: 0,
    };
    this.steps.push(entry);
    return entry;
  }

  startTool({
    id = null,
    toolName,
    caller = "agent",
    arguments: args = null,
    startedAt = null,
  }) {
    if (!toolName) return null;
    const stepId = id || v4();
    const start = startedAt ?? Date.now();
    const sanitizedArgs = sanitizeToolArgs(args);

    const existing = this.steps.find((s) => s.id === stepId);
    if (existing) {
      existing.toolName = toolName;
      existing.caller = caller || existing.caller || "agent";
      existing.arguments = sanitizedArgs;
      existing.status = "running";
      existing.startedAt = existing.startedAt ?? start;
      return existing;
    }

    if (this.steps.length >= MAX_TRACE_STEPS) return null;
    const entry = {
      id: stepId,
      kind: "tool",
      toolName,
      caller: caller || "agent",
      arguments: sanitizedArgs,
      resultPreview: null,
      status: "running",
      error: null,
      startedAt: start,
      endedAt: null,
      durationMs: null,
    };
    this.steps.push(entry);
    return entry;
  }

  finishTool(id, { result = undefined, error = null, endedAt = null } = {}) {
    if (!id) return null;
    const entry = this.steps.find((s) => s.id === id);
    if (!entry) return null;

    const end = endedAt ?? Date.now();
    entry.endedAt = end;
    entry.durationMs = Math.max(0, end - (entry.startedAt ?? end));
    if (error) {
      entry.status = "error";
      entry.error = truncateTraceString(error?.message || error, 300);
      entry.resultPreview = null;
    } else {
      entry.status = "complete";
      entry.error = null;
      entry.resultPreview =
        result !== undefined ? formatToolResultPreview(result) : null;
    }
    return entry;
  }

  getTrace() {
    return this.steps.map((step) => ({ ...step }));
  }
}

module.exports = {
  ActivityTraceRecorder,
  sanitizeToolArgs,
  formatToolResultPreview,
  stripThoughtWrapperTags,
  extractTurnReasoning,
};
