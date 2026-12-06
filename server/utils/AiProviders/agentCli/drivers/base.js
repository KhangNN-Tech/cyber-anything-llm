const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const EFFORT_SUFFIXES = ["-low", "-medium", "-high", "-xhigh", "-max"];

/**
 * Checks whether a path exists and is executable.
 * @param {string} filePath
 * @returns {boolean}
 */
function isExecutable(filePath) {
  if (!filePath || typeof filePath !== "string") return false;
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    const stat = fs.statSync(filePath);
    return stat.isFile() || stat.isSymbolicLink();
  } catch {
    return false;
  }
}

/**
 * Auto-detects a CLI binary by checking custom path, common install directories, and PATH.
 * @param {string} binaryName
 * @param {string|null} customPath
 * @param {string[]} extraCandidates
 * @returns {string|null}
 */
function detectBinaryPath(
  binaryName,
  customPath = null,
  extraCandidates = []
) {
  if (customPath && isExecutable(customPath.trim())) {
    return customPath.trim();
  }

  const home = os.homedir();
  const candidates = [
    path.join(home, ".local", "bin", binaryName),
    `/opt/homebrew/bin/${binaryName}`,
    `/usr/local/bin/${binaryName}`,
    `/usr/bin/${binaryName}`,
    path.join(home, ".npm-global", "bin", binaryName),
    ...extraCandidates,
  ];

  for (const candidate of candidates) {
    if (isExecutable(candidate)) return candidate;
  }

  const pathEnv = process.env.PATH || "";
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, binaryName);
    if (isExecutable(candidate)) return candidate;
  }

  return null;
}

/**
 * Runs a CLI command and returns stdout/stderr.
 * @param {string} binPath
 * @param {string[]} args
 * @param {{ timeoutMs?: number, cwd?: string }} options
 * @returns {Promise<{ stdout: string, stderr: string, code: number }>}
 */
function runExecFile(binPath, args = [], { timeoutMs = 15000, cwd } = {}) {
  return new Promise((resolve) => {
    execFile(
      binPath,
      args,
      {
        timeout: timeoutMs,
        cwd: cwd || os.tmpdir(),
        maxBuffer: 4 * 1024 * 1024,
        env: process.env,
      },
      (error, stdout, stderr) => {
        resolve({
          stdout: (stdout || "").toString(),
          stderr: (stderr || "").toString(),
          code: error ? (typeof error.code === "number" ? error.code : 1) : 0,
        });
      }
    );
  });
}

/**
 * Checks whether a model ID already encodes an effort suffix (e.g. -low, -high).
 * @param {string} modelId
 * @returns {boolean}
 */
function supportsEffortFlag(modelId = "") {
  const lower = String(modelId || "").toLowerCase().trim();
  if (!lower) return true;
  return !EFFORT_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

/**
 * Formats AnythingLLM chat messages array into a single prompt string for CLI agents.
 * @param {Array<{ role: string, content: string | Array }>} messages
 * @returns {string}
 */
function formatMessagesAsPrompt(messages = []) {
  if (!Array.isArray(messages) || messages.length === 0) return "";
  if (messages.length === 1 && messages[0]?.role === "user") {
    return extractMessageText(messages[0].content);
  }

  const sections = [];
  for (const msg of messages) {
    const text = extractMessageText(msg?.content);
    if (!text) continue;
    const role = String(msg?.role || "user").toLowerCase();
    if (role === "system") {
      sections.push(`[System Instructions]\n${text}`);
    } else if (role === "assistant") {
      sections.push(`[Assistant]\n${text}`);
    } else {
      sections.push(`[User]\n${text}`);
    }
  }
  return sections.join("\n\n");
}

function extractMessageText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part?.type === "text" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

module.exports = {
  isExecutable,
  detectBinaryPath,
  runExecFile,
  supportsEffortFlag,
  formatMessagesAsPrompt,
};
