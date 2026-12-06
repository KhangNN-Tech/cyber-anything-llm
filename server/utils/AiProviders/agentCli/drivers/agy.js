const os = require("os");
const { spawn } = require("child_process");
const { detectBinaryPath, runExecFile, supportsEffortFlag } = require("./base");

/**
 * Persistent warm session for Antigravity CLI (`agy`) using NDJSON stream-json protocol.
 * Mirrors the architecture of AntigravityBridge.swift from memory-local-knowleged.
 */
class PersistentAgySession {
  constructor({ cliPath, model, effort, workingDirectory }) {
    this.key = JSON.stringify({ cliPath, model, effort, workingDirectory });
    this.cliPath = cliPath;
    this.model = model || "";
    this.effort = effort || "auto";
    this.workingDirectory = workingDirectory || os.tmpdir();

    this.isInitialized = false;
    this.conversationId = null;
    this.isEOF = false;
    this.stderrText = "";
    this.lineBuffer = "";
    this.queuedLines = [];
    this.lineWaiters = [];

    const args = [
      "--print",
      "",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--disable-slash-commands",
      "--print-timeout",
      "0s",
    ];

    if (this.model) {
      args.push("--model", this.model);
    }
    if (
      this.effort &&
      this.effort !== "auto" &&
      supportsEffortFlag(this.model)
    ) {
      args.push("--effort", this.effort);
    }

    this.process = spawn(this.cliPath, args, {
      cwd: this.workingDirectory,
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env,
    });

    this.process.stdin.on("error", () => this.#handleEOF());

    this.process.stdout.setEncoding("utf8");
    this.process.stdout.on("data", (chunk) => this.#handleStdoutChunk(chunk));
    this.process.stdout.on("end", () => this.#handleEOF());

    this.process.stderr.setEncoding("utf8");
    this.process.stderr.on("data", (chunk) => {
      this.stderrText += chunk;
      if (this.stderrText.length > 8192) {
        this.stderrText = this.stderrText.slice(-4096);
      }
    });

    this.process.on("exit", () => this.#handleEOF());
    this.process.on("error", (err) => {
      this.stderrText += `\n${err.message}`;
      this.#handleEOF();
    });
  }

  get isAlive() {
    return (
      !this.isEOF &&
      this.process &&
      this.process.exitCode === null &&
      !this.process.killed
    );
  }

  recentStderr() {
    return this.stderrText.trim();
  }

  #handleStdoutChunk(chunk) {
    this.lineBuffer += chunk;
    const lines = this.lineBuffer.split("\n");
    this.lineBuffer = lines.pop() || "";

    for (const line of lines) {
      this.#enqueueLine(line);
    }
  }

  #handleEOF() {
    if (this.isEOF) return;
    this.isEOF = true;
    if (this.lineBuffer.trim()) {
      this.#enqueueLine(this.lineBuffer);
      this.lineBuffer = "";
    }
    while (this.lineWaiters.length > 0) {
      const resolve = this.lineWaiters.shift();
      resolve(null);
    }
  }

  #enqueueLine(line) {
    if (this.lineWaiters.length > 0) {
      const resolve = this.lineWaiters.shift();
      resolve(line);
    } else {
      this.queuedLines.push(line);
    }
  }

  nextLine() {
    if (this.queuedLines.length > 0) {
      return Promise.resolve(this.queuedLines.shift());
    }
    if (this.isEOF) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      this.lineWaiters.push(resolve);
    });
  }

  sendUserMessage(content) {
    const payload =
      JSON.stringify({
        event: "user",
        message: { content },
      }) + "\n";
    this.process.stdin.write(payload, "utf8");
  }

  terminate() {
    this.isEOF = true;
    try {
      this.process?.stdin?.end();
    } catch {}
    try {
      if (this.process && this.process.exitCode === null) {
        this.process.kill("SIGTERM");
      }
    } catch {}
    while (this.lineWaiters.length > 0) {
      const resolve = this.lineWaiters.shift();
      resolve(null);
    }
  }
}

function classifyAgyError(message, timeoutSeconds) {
  const lower = String(message || "").toLowerCase();
  if (
    lower.includes("not logged") ||
    lower.includes("sign in") ||
    lower.includes("unauthenticated") ||
    lower.includes("auth")
  ) {
    return new Error(
      "Antigravity CLI (agy) is not authenticated. Please run `agy` in your terminal to sign in."
    );
  }
  if (
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("429")
  ) {
    return new Error(`Antigravity CLI quota exceeded: ${message}`);
  }
  if (lower.includes("timeout") || lower.includes("deadline_exceeded")) {
    return new Error(`Antigravity CLI timed out after ${timeoutSeconds}s.`);
  }
  return new Error(`Antigravity CLI error: ${message}`);
}

class AgyCliDriver {
  constructor() {
    this.id = "agy";
    this.name = "Antigravity CLI (agy)";
    this.binaryName = "agy";
    this.persistentSession = null;
    this.turnQueue = Promise.resolve();
    this.isTurnInFlight = false;
    this.warmingKey = null;
    this.warmingPromise = null;
    this.lastWarmError = null;
    this.lastWarmErrorKey = null;
  }

  detectPath(customPath = null) {
    return detectBinaryPath("agy", customPath);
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

  async listModels(customPath = null) {
    const cliPath = this.detectPath(customPath);
    if (!cliPath) {
      return {
        models: [],
        error:
          "Antigravity CLI (agy) not found. Install agy or configure its binary path.",
      };
    }

    const { stdout, stderr, code } = await runExecFile(cliPath, ["models"], {
      timeoutMs: 20000,
    });

    if (code !== 0) {
      const combined = `${stdout}\n${stderr}`.toLowerCase();
      if (combined.includes("sign in") || combined.includes("not logged")) {
        return {
          models: [],
          error:
            "Antigravity CLI (agy) is not signed in. Run `agy` in terminal to authenticate.",
        };
      }
      return {
        models: [],
        error: (stderr || stdout || "Failed to list agy models").trim(),
      };
    }

    const models = [];
    for (const rawLine of stdout.split(/\r?\n/)) {
      const cleaned = (rawLine.split("\r").pop() || "").trim();
      if (!cleaned || cleaned.startsWith("Fetching")) continue;
      const match = cleaned.match(/^(\S+)(?:\s+(.+))?$/);
      if (!match) continue;
      const id = match[1].trim();
      const name = (match[2] || id).trim();
      if (id && !id.includes("...")) {
        models.push({ id, name });
      }
    }

    return { models, error: null };
  }

  #buildSessionKey({ cliPath, model = null, effort = "auto" }) {
    const workingDirectory = os.tmpdir();
    const rawModel =
      String(model || "")
        .trim()
        .split(/\s+/)[0] || "";
    const cleanModel = rawModel.toLowerCase() === "default" ? "" : rawModel;
    const normalizedEffort =
      String(effort || "auto")
        .toLowerCase()
        .trim() || "auto";
    return {
      workingDirectory,
      cleanModel,
      effort: normalizedEffort,
      key: JSON.stringify({
        cliPath,
        model: cleanModel,
        effort: normalizedEffort,
        workingDirectory,
      }),
    };
  }

  /**
   * Returns current readiness status of the Antigravity CLI session without
   * spawning any subprocesses.
   */
  getReadinessStatus({ model = null, effort = "auto", cliPath = null } = {}) {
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
          "Antigravity CLI (agy) not found. Please install `agy` or set AGENT_CLI_PATH.",
      };
    }

    const { key } = this.#buildSessionKey({
      cliPath: resolvedPath,
      model,
      effort,
    });

    if (
      this.persistentSession &&
      this.persistentSession.key === key &&
      this.persistentSession.isAlive &&
      this.persistentSession.isInitialized
    ) {
      return {
        cliType: this.id,
        installed: true,
        warm: true,
        warming: false,
        busy: this.isTurnInFlight,
        status: "ready",
        error: null,
      };
    }

    if (this.warmingKey === key && this.warmingPromise) {
      return {
        cliType: this.id,
        installed: true,
        warm: false,
        warming: true,
        busy: this.isTurnInFlight,
        status: "warming",
        error: null,
      };
    }

    if (this.isTurnInFlight) {
      return {
        cliType: this.id,
        installed: true,
        warm: false,
        warming: true,
        busy: true,
        status: "warming",
        error: null,
      };
    }

    if (this.lastWarmError && this.lastWarmErrorKey === key) {
      return {
        cliType: this.id,
        installed: true,
        warm: false,
        warming: false,
        busy: false,
        status: "error",
        error: this.lastWarmError,
      };
    }

    return {
      cliType: this.id,
      installed: true,
      warm: false,
      warming: false,
      busy: false,
      status: "idle",
      error: null,
    };
  }

  /**
   * Pre-warms a persistent `agy` stream-json session so first chat turns
   * avoid cold-start initialization errors and latency.
   */
  async warmUp({
    model = null,
    effort = "auto",
    cliPath = null,
    timeoutSeconds = 45,
  } = {}) {
    const resolvedPath = this.detectPath(cliPath);
    if (!resolvedPath) {
      const error =
        "Antigravity CLI (agy) not found. Please install `agy` or set AGENT_CLI_PATH.";
      return {
        cliType: this.id,
        installed: false,
        warm: false,
        warming: false,
        busy: false,
        status: "offline",
        error,
      };
    }

    const { key } = this.#buildSessionKey({
      cliPath: resolvedPath,
      model,
      effort,
    });

    if (
      this.persistentSession &&
      this.persistentSession.key === key &&
      this.persistentSession.isAlive &&
      this.persistentSession.isInitialized
    ) {
      this.lastWarmError = null;
      this.lastWarmErrorKey = null;
      return this.getReadinessStatus({ model, effort, cliPath });
    }

    if (this.warmingKey === key && this.warmingPromise) {
      return await this.warmingPromise;
    }

    if (this.isTurnInFlight) {
      return this.getReadinessStatus({ model, effort, cliPath });
    }

    const runWarm = async () => {
      if (this.isTurnInFlight) {
        return this.getReadinessStatus({ model, effort, cliPath });
      }
      try {
        this.lastWarmError = null;
        this.lastWarmErrorKey = null;
        await this.#ensureSession({
          cliPath: resolvedPath,
          model,
          effort,
          timeoutSeconds: Math.max(15, Number(timeoutSeconds) || 45),
        });
      } catch (err) {
        this.lastWarmError = err?.message || "Failed to initialize agy CLI.";
        this.lastWarmErrorKey = key;
      } finally {
        if (this.warmingKey === key) {
          this.warmingKey = null;
          this.warmingPromise = null;
        }
      }
      return this.getReadinessStatus({ model, effort, cliPath });
    };

    this.warmingKey = key;
    const next = this.turnQueue.then(runWarm, runWarm);
    this.turnQueue = next.catch(() => {});
    this.warmingPromise = next;
    return await next;
  }

  #invalidateSession(session) {
    if (this.persistentSession === session) {
      this.persistentSession = null;
    }
    session?.terminate();
  }

  async #ensureSession({ cliPath, model, effort, timeoutSeconds, signal }) {
    if (signal?.aborted) {
      throw new Error("Request aborted.");
    }

    const {
      workingDirectory,
      cleanModel,
      effort: normalizedEffort,
      key,
    } = this.#buildSessionKey({ cliPath, model, effort });

    if (
      this.persistentSession &&
      this.persistentSession.key === key &&
      this.persistentSession.isAlive &&
      this.persistentSession.isInitialized
    ) {
      return this.persistentSession;
    }

    if (this.persistentSession) {
      this.persistentSession.terminate();
      this.persistentSession = null;
    }

    const session = new PersistentAgySession({
      cliPath,
      model: cleanModel,
      effort: normalizedEffort,
      workingDirectory,
    });
    this.persistentSession = session;

    const initTimeoutMs = Math.min(45, Math.max(15, timeoutSeconds)) * 1000;
    const initTimer = setTimeout(() => {
      this.#invalidateSession(session);
    }, initTimeoutMs);

    const onAbort = () => this.#invalidateSession(session);
    signal?.addEventListener("abort", onAbort, { once: true });

    let initError = null;
    try {
      while (true) {
        const rawLine = await session.nextLine();
        if (rawLine === null) break;
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith("{")) continue;
        try {
          const evt = JSON.parse(trimmed);
          if (evt.event === "init") {
            session.isInitialized = true;
            session.conversationId = evt.conversation_id || null;
            this.lastWarmError = null;
            this.lastWarmErrorKey = null;
            return session;
          }
          if (
            evt.event === "result" &&
            evt.result &&
            (String(evt.result.status || "").toUpperCase() === "ERROR" ||
              evt.result.error)
          ) {
            initError =
              evt.result.error ||
              "Failed to initialize Antigravity CLI session.";
            break;
          }
        } catch {}
      }
    } finally {
      clearTimeout(initTimer);
      signal?.removeEventListener("abort", onAbort);
    }

    if (signal?.aborted) {
      this.#invalidateSession(session);
      throw new Error("Request aborted.");
    }

    const errDetails = initError || session.recentStderr();
    this.#invalidateSession(session);
    throw classifyAgyError(
      errDetails || "Failed to initialize Antigravity CLI session.",
      timeoutSeconds
    );
  }

  /**
   * Executes a prompt turn against the persistent agy session.
   * Serialized via `turnQueue` so concurrent requests don't interleave on stdin/stdout.
   */
  runPrompt({
    prompt,
    model = null,
    effort = "auto",
    cliPath = null,
    timeoutSeconds = 120,
    onDelta = null,
    signal = null,
  }) {
    const run = async () => {
      if (signal?.aborted) {
        throw new Error("Request aborted.");
      }
      this.isTurnInFlight = true;
      try {
        const resolvedPath = this.detectPath(cliPath);
        if (!resolvedPath) {
          throw new Error(
            "Antigravity CLI (agy) not found. Please install `agy` or set AGENT_CLI_PATH."
          );
        }

        const effectiveTimeout = Math.max(15, Number(timeoutSeconds) || 120);
        const session = await this.#ensureSession({
          cliPath: resolvedPath,
          model,
          effort,
          timeoutSeconds: effectiveTimeout,
          signal,
        });

        const watchdog = setTimeout(() => {
          this.#invalidateSession(session);
        }, effectiveTimeout * 1000);

        const onAbort = () => this.#invalidateSession(session);
        signal?.addEventListener("abort", onAbort, { once: true });

        try {
          session.sendUserMessage(prompt);

          let streamedText = "";
          while (true) {
            const rawLine = await session.nextLine();
            if (rawLine === null) break;
            if (signal?.aborted) {
              this.#invalidateSession(session);
              throw new Error("Request aborted.");
            }

            const trimmed = rawLine.trim();
            if (!trimmed.startsWith("{")) continue;

            let evt;
            try {
              evt = JSON.parse(trimmed);
            } catch {
              continue;
            }

            if (evt.event === "step_update" && evt.step_update) {
              const step = evt.step_update;
              if (step.thinking_delta && onDelta) {
                onDelta({ type: "thinking", content: step.thinking_delta });
              }
              if (step.text_delta) {
                streamedText += step.text_delta;
                if (onDelta) {
                  onDelta({ type: "text", content: step.text_delta });
                }
              }
            } else if (evt.event === "result" && evt.result) {
              const res = evt.result;
              if (
                String(res.status || "").toUpperCase() === "ERROR" ||
                res.error
              ) {
                throw classifyAgyError(
                  res.error || "Unknown error",
                  effectiveTimeout
                );
              }
              if (res.finished_reason === "print_timeout") {
                throw new Error(
                  `Antigravity CLI timed out after ${effectiveTimeout}s.`
                );
              }

              const finalText = res.response || streamedText || "";
              return {
                text: finalText,
                streamed: streamedText.length > 0,
                usage: {
                  prompt_tokens: res.usage?.input_tokens || 0,
                  completion_tokens: res.usage?.output_tokens || 0,
                },
              };
            }
          }

          if (signal?.aborted) {
            throw new Error("Request aborted.");
          }
          const errDetails = session.recentStderr();
          this.#invalidateSession(session);
          throw classifyAgyError(
            errDetails || "Antigravity CLI process exited unexpectedly.",
            effectiveTimeout
          );
        } finally {
          clearTimeout(watchdog);
          signal?.removeEventListener("abort", onAbort);
        }
      } finally {
        this.isTurnInFlight = false;
      }
    };

    const next = this.turnQueue.then(run, run);
    this.turnQueue = next.catch(() => {});
    return next;
  }
}

module.exports = { AgyCliDriver };
