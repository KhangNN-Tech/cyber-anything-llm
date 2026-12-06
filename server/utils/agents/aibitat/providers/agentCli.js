const Provider = require("./ai-provider.js");
const InheritMultiple = require("./helpers/classes.js");
const UnTooled = require("./helpers/untooled.js");
const { RetryError } = require("../error.js");
const { getCliDriver } = require("../../../AiProviders/agentCli/drivers");
const {
  formatMessagesAsPrompt,
} = require("../../../AiProviders/agentCli/drivers/base");

/**
 * The agent provider for AI Agent CLI (`agy`, `codex`, etc.).
 * Uses prompt-based tool calling via UnTooled while delegating completions
 * and streaming deltas to the configured CLI driver.
 */
class AgentCliProvider extends InheritMultiple([Provider, UnTooled]) {
  model;

  /**
   * @param {{model?: string}} config
   */
  constructor(config = {}) {
    super();
    this.providerTag = "agent-cli";
    this.cliType = (process.env.AGENT_CLI_TYPE || "agy").toLowerCase().trim();
    this.cliPath = process.env.AGENT_CLI_PATH || null;
    this.effort = (process.env.AGENT_CLI_EFFORT || "auto").toLowerCase().trim();
    this.timeoutSeconds = Number(process.env.AGENT_CLI_TIMEOUT_SECONDS) || 120;
    this.driver = getCliDriver(this.cliType);

    const configuredModel =
      config?.model || process.env.AGENT_CLI_MODEL_PREF || "";
    this.model =
      configuredModel.toLowerCase() === "default" ? "" : configuredModel;

    this._client = null;
    this.verbose = true;
  }

  get client() {
    return this._client;
  }

  abortableClients() {
    return [];
  }

  get supportsAgentStreaming() {
    return true;
  }

  supportsNativeToolCalling() {
    return false;
  }

  async #handleFunctionCallChat({ messages = [] }) {
    const prompt = formatMessagesAsPrompt(messages);
    const res = await this.driver.runPrompt({
      prompt,
      model: this.model,
      effort: this.effort,
      cliPath: this.cliPath,
      timeoutSeconds: this.timeoutSeconds,
      signal: this.abortSignal || null,
    });
    return res?.text ?? "";
  }

  async #handleFunctionCallStream({ messages = [] }) {
    const prompt = formatMessagesAsPrompt(messages);
    const driver = this.driver;
    const model = this.model;
    const effort = this.effort;
    const cliPath = this.cliPath;
    const timeoutSeconds = this.timeoutSeconds;
    const signal = this.abortSignal || null;

    return {
      [Symbol.asyncIterator]: () => {
        const queue = [];
        let done = false;
        let error = null;
        let waiter = null;

        const push = (chunk) => {
          if (waiter) {
            const resolve = waiter;
            waiter = null;
            resolve({ value: chunk, done: false });
          } else {
            queue.push(chunk);
          }
        };

        const finish = (err = null) => {
          done = true;
          error = err;
          if (waiter) {
            const resolve = waiter;
            waiter = null;
            resolve({ value: undefined, done: true });
          }
        };

        driver
          .runPrompt({
            prompt,
            model,
            effort,
            cliPath,
            timeoutSeconds,
            signal,
            onDelta: (delta) => {
              if (delta?.type === "thinking" && delta.content) {
                push({
                  choices: [{ delta: { reasoning_content: delta.content } }],
                });
              } else if (delta?.type === "text" && delta.content) {
                push({
                  choices: [{ delta: { content: delta.content } }],
                });
              }
            },
          })
          .then((res) => {
            if (!res.streamed && res.text) {
              push({
                choices: [{ delta: { content: res.text } }],
              });
            }
            finish(null);
          })
          .catch((err) => finish(err));

        return {
          next: () => {
            if (queue.length > 0) {
              return Promise.resolve({ value: queue.shift(), done: false });
            }
            if (done) {
              if (error) return Promise.reject(error);
              return Promise.resolve({ value: undefined, done: true });
            }
            return new Promise((resolve, reject) => {
              waiter = (res) => {
                if (res.done && error) reject(error);
                else resolve(res);
              };
            });
          },
        };
      },
    };
  }

  async stream(messages, functions = [], eventHandler = null) {
    try {
      return await UnTooled.prototype.stream.call(
        this,
        messages,
        functions,
        this.#handleFunctionCallStream.bind(this),
        eventHandler
      );
    } catch (error) {
      if (String(error?.message || "").toLowerCase().includes("rate limit")) {
        throw new RetryError(error.message);
      }
      throw error;
    }
  }

  async complete(messages, functions = []) {
    try {
      return await UnTooled.prototype.complete.call(
        this,
        messages,
        functions,
        this.#handleFunctionCallChat.bind(this)
      );
    } catch (error) {
      if (String(error?.message || "").toLowerCase().includes("rate limit")) {
        throw new RetryError(error.message);
      }
      throw error;
    }
  }

  getCost() {
    return 0;
  }
}

module.exports = AgentCliProvider;
