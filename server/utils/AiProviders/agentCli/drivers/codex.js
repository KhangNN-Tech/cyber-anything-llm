const os = require("os");
const { spawn } = require("child_process");
const { detectBinaryPath, runExecFile } = require("./base");

const DEFAULT_CODEX_MODELS = [
  { id: "gpt-5.2-codex", name: "GPT-5.2 Codex" },
  { id: "gpt-5.1-codex", name: "GPT-5.1 Codex" },
  { id: "gpt-5-codex", name: "GPT-5 Codex" },
  { id: "o4-mini", name: "o4-mini" },
  { id: "o3", name: "o3" },
  { id: "codex-mini-latest", name: "Codex Mini Latest" },
];

/**
 * Driver for OpenAI Codex CLI (`codex`).
 * Uses `codex exec --json --skip-git-repo-check --sandbox read-only` with prompt on stdin.
 */
class CodexCliDriver {
  constructor() {
    this.id = "codex";
    this.name = "OpenAI Codex CLI (codex)";
    this.binaryName = "codex";
  }

  detectPath(customPath = null) {
    return detectBinaryPath("codex", customPath);
  }

  async checkStatus(customPath = null) {
    const cliPath = this.detectPath(customPath);
    if (!cliPath) {
      return {
        id: this.id,
        name: this.name,
        installed: false,
        path: null,
        version: null,
      };
    }
    const { stdout, code } = await runExecFile(cliPath, ["--version"], {
      timeoutMs: 8000,
    });
    return {
      id: this.id,
      name: this.name,
      installed: code === 0,
      path: cliPath,
      version: code === 0 ? stdout.trim() : null,
    };
  }

  getReadinessStatus({ cliPath = null } = {}) {
    const resolvedPath = this.detectPath(cliPath);
    if (!resolvedPath) {
      return {
        cliType: this.id,
        installed: false,
        warm: false,
        warming: false,
        busy: false,
        status: "offline",
        error:
          "OpenAI Codex CLI (codex) not found. Install `@openai/codex` or configure its binary path.",
      };
    }
    return {
      cliType: this.id,
      installed: true,
      warm: true,
      warming: false,
      busy: false,
      status: "ready",
      error: null,
    };
  }

  async warmUp({ cliPath = null } = {}) {
    return this.getReadinessStatus({ cliPath });
  }

  async listModels(customPath = null) {
    const cliPath = this.detectPath(customPath);
    if (!cliPath) {
      return {
        models: DEFAULT_CODEX_MODELS,
        error:
          "OpenAI Codex CLI (codex) not found. Install `@openai/codex` or configure its binary path.",
      };
    }
    // Codex CLI does not have a dedicated `models` subcommand yet; return curated Codex models.
    return { models: DEFAULT_CODEX_MODELS, error: null };
  }

  runPrompt({
    prompt,
    model = null,
    effort = "auto",
    cliPath = null,
    timeoutSeconds = 120,
    onDelta = null,
    signal = null,
  }) {
    return new Promise((resolve, reject) => {
      const resolvedPath = this.detectPath(cliPath);
      if (!resolvedPath) {
        return reject(
          new Error(
            "OpenAI Codex CLI (codex) not found. Please install `@openai/codex` or set AGENT_CLI_PATH."
          )
        );
      }

      const effectiveTimeout = Math.max(15, Number(timeoutSeconds) || 120);
      const args = [
        "exec",
        "--json",
        "--skip-git-repo-check",
        "--sandbox",
        "read-only",
      ];

      const rawModel = String(model || "").trim();
      const cleanModel = rawModel.toLowerCase() === "default" ? "" : rawModel;
      if (cleanModel) {
        args.push("--model", cleanModel);
      }
      if (effort && effort !== "auto") {
        const mappedEffort = effort === "max" ? "xhigh" : effort;
        args.push("-c", `model_reasoning_effort="${mappedEffort}"`);
      }
      args.push("-");

      const child = spawn(resolvedPath, args, {
        cwd: os.tmpdir(),
        stdio: ["pipe", "pipe", "pipe"],
        env: process.env,
      });

      let settled = false;
      let lineBuffer = "";
      let stderrText = "";
      let collectedText = "";
      let streamed = false;
      let usage = { prompt_tokens: 0, completion_tokens: 0 };

      const finish = (err, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        if (err) reject(err);
        else resolve(result);
      };

      const onAbort = () => {
        try {
          child.kill("SIGTERM");
        } catch {}
        finish(new Error("Request aborted."));
      };
      signal?.addEventListener("abort", onAbort, { once: true });

      const timer = setTimeout(() => {
        try {
          child.kill("SIGTERM");
        } catch {}
        finish(
          new Error(`OpenAI Codex CLI timed out after ${effectiveTimeout}s.`)
        );
      }, effectiveTimeout * 1000);

      const processLine = (rawLine) => {
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith("{")) return;
        let evt;
        try {
          evt = JSON.parse(trimmed);
        } catch {
          return;
        }

        if (evt.type === "item.completed" && evt.item) {
          if (evt.item.type === "reasoning" && evt.item.text && onDelta) {
            onDelta({ type: "thinking", content: evt.item.text });
          } else if (
            evt.item.type === "agent_message" &&
            typeof evt.item.text === "string"
          ) {
            const chunk = evt.item.text;
            collectedText += (collectedText ? "\n" : "") + chunk;
            if (onDelta) {
              streamed = true;
              onDelta({ type: "text", content: chunk });
            }
          }
        } else if (evt.type === "turn.completed" && evt.usage) {
          usage = {
            prompt_tokens: evt.usage.input_tokens || 0,
            completion_tokens: evt.usage.output_tokens || 0,
          };
        } else if (evt.type === "error" || evt.type === "turn.failed") {
          const msg =
            evt.message || evt.error?.message || "Codex CLI turn failed";
          finish(new Error(`OpenAI Codex CLI error: ${msg}`));
        }
      };

      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk) => {
        lineBuffer += chunk;
        const lines = lineBuffer.split("\n");
        lineBuffer = lines.pop() || "";
        for (const line of lines) processLine(line);
      });

      child.stderr.setEncoding("utf8");
      child.stderr.on("data", (chunk) => {
        stderrText += chunk;
        if (stderrText.length > 8192) stderrText = stderrText.slice(-4096);
      });

      child.on("error", (err) => {
        finish(new Error(`Failed to launch Codex CLI: ${err.message}`));
      });

      child.on("close", (code) => {
        if (lineBuffer.trim()) processLine(lineBuffer);
        if (settled) return;
        if (code !== 0 && !collectedText) {
          return finish(
            new Error(
              `OpenAI Codex CLI exited with code ${code}: ${stderrText.trim() || "Unknown error"}`
            )
          );
        }
        finish(null, {
          text: collectedText,
          streamed,
          usage,
        });
      });

      child.stdin.write(prompt, "utf8");
      child.stdin.end();
    });
  }
}

module.exports = { CodexCliDriver, DEFAULT_CODEX_MODELS };
