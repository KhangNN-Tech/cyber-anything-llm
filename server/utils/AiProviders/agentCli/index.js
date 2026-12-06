const { NativeEmbedder } = require("../../EmbeddingEngines/native");
const {
  writeResponseChunk,
  clientAbortedHandler,
  formatChatHistory,
} = require("../../helpers/chat/responses");
const {
  LLMPerformanceMonitor,
} = require("../../helpers/chat/LLMPerformanceMonitor");
const { v4: uuidv4 } = require("uuid");
const { getCliDriver } = require("./drivers");
const { formatMessagesAsPrompt } = require("./drivers/base");

class AgentCliLLM {
  constructor(embedder = null, modelPreference = null) {
    this.className = "AgentCliLLM";
    this.cliType = (process.env.AGENT_CLI_TYPE || "agy").toLowerCase().trim();
    this.cliPath = process.env.AGENT_CLI_PATH || null;
    this.model = modelPreference || process.env.AGENT_CLI_MODEL_PREF || "";
    this.effort = (process.env.AGENT_CLI_EFFORT || "auto").toLowerCase().trim();
    this.timeoutSeconds = Number(process.env.AGENT_CLI_TIMEOUT_SECONDS) || 120;
    this.driver = getCliDriver(this.cliType);
    this.embedder = embedder ?? new NativeEmbedder();

    this.limits = {
      history: this.promptWindowLimit() * 0.15,
      system: this.promptWindowLimit() * 0.15,
      user: this.promptWindowLimit() * 0.7,
    };

    this.#log(
      `initialized with cli=${this.cliType}, model=${this.model || "(default)"}, effort=${this.effort}`
    );
  }

  #log(text, ...args) {
    console.log(`\x1b[32m[AgentCliLLM]\x1b[0m ${text}`, ...args);
  }

  #appendContext(contextTexts = []) {
    if (!contextTexts || !contextTexts.length) return "";
    return (
      "\nContext:\n" +
      contextTexts
        .map((text, i) => {
          return `[CONTEXT ${i}]:\n${text}\n[END CONTEXT ${i}]\n\n`;
        })
        .join("")
    );
  }

  streamingEnabled() {
    return "streamGetChatCompletion" in this;
  }

  static promptWindowLimit(_modelName) {
    return Number(process.env.AGENT_CLI_TOKEN_LIMIT) || 128000;
  }

  promptWindowLimit() {
    return AgentCliLLM.promptWindowLimit(this.model);
  }

  isValidChatCompletionModel(_modelName = "") {
    return true;
  }

  constructPrompt({
    systemPrompt = "",
    contextTexts = [],
    chatHistory = [],
    userPrompt = "",
  }) {
    const prompt = {
      role: "system",
      content: `${systemPrompt}${this.#appendContext(contextTexts)}`,
    };
    return [
      prompt,
      ...formatChatHistory(chatHistory, this.#compressMessage),
      { role: "user", content: userPrompt },
    ];
  }

  #compressMessage(msg) {
    return msg;
  }

  async getChatCompletion(messages = null, _options = {}) {
    const prompt = formatMessagesAsPrompt(messages);
    const result = await LLMPerformanceMonitor.measureAsyncFunction(
      this.driver.runPrompt({
        prompt,
        model: this.model,
        effort: this.effort,
        cliPath: this.cliPath,
        timeoutSeconds: this.timeoutSeconds,
      })
    );

    const textResponse = result.output?.text || "";
    const promptTokens =
      result.output?.usage?.prompt_tokens ||
      LLMPerformanceMonitor.countTokens(messages);
    const completionTokens =
      result.output?.usage?.completion_tokens ||
      LLMPerformanceMonitor.countTokens([{ content: textResponse }]);

    return {
      textResponse,
      metrics: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
        outputTps: completionTokens / result.duration,
        duration: result.duration,
        model: this.model || this.cliType,
        provider: this.className,
        timestamp: new Date(),
      },
    };
  }

  async streamGetChatCompletion(messages = null, _options = {}) {
    const prompt = formatMessagesAsPrompt(messages);
    const abortController = new AbortController();

    const asyncIterable = {
      abortController,
      [Symbol.asyncIterator]: () => {
        const queue = [];
        let done = false;
        let error = null;
        let waiter = null;

        const push = (item) => {
          if (waiter) {
            const resolve = waiter;
            waiter = null;
            resolve({ value: item, done: false });
          } else {
            queue.push(item);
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

        this.driver
          .runPrompt({
            prompt,
            model: this.model,
            effort: this.effort,
            cliPath: this.cliPath,
            timeoutSeconds: this.timeoutSeconds,
            signal: abortController.signal,
            onDelta: (delta) => push(delta),
          })
          .then((res) => {
            if (!res.streamed && res.text) {
              push({ type: "text", content: res.text });
            }
            push({ type: "usage", usage: res.usage });
            finish(null);
          })
          .catch((err) => {
            finish(err);
          });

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

    const measuredStreamRequest = await LLMPerformanceMonitor.measureStream({
      func: Promise.resolve(asyncIterable),
      messages,
      runPromptTokenCalculation: true,
      modelTag: this.model || this.cliType,
      provider: this.className,
    });

    return measuredStreamRequest;
  }

  handleStream(response, stream, responseProps) {
    const { uuid = uuidv4(), sources = [] } = responseProps;

    return new Promise(async (resolve) => {
      let fullText = "";
      let reasoningText = "";

      const handleAbort = () => {
        stream?.abortController?.abort();
        stream?.endMeasurement({
          completion_tokens: LLMPerformanceMonitor.countTokens(fullText),
        });
        clientAbortedHandler(resolve, fullText);
      };
      response.on("close", handleAbort);

      try {
        for await (const chunk of stream) {
          if (!chunk) continue;

          if (chunk.type === "thinking" && chunk.content) {
            if (reasoningText.length === 0) {
              writeResponseChunk(response, {
                uuid,
                sources: [],
                type: "textResponseChunk",
                textResponse: `<think>${chunk.content}`,
                close: false,
                error: false,
              });
              reasoningText += `<think>${chunk.content}`;
            } else {
              writeResponseChunk(response, {
                uuid,
                sources: [],
                type: "textResponseChunk",
                textResponse: chunk.content,
                close: false,
                error: false,
              });
              reasoningText += chunk.content;
            }
          } else if (chunk.type === "text" && chunk.content) {
            if (reasoningText.length > 0) {
              writeResponseChunk(response, {
                uuid,
                sources: [],
                type: "textResponseChunk",
                textResponse: `</think>`,
                close: false,
                error: false,
              });
              fullText += `${reasoningText}</think>`;
              reasoningText = "";
            }
            fullText += chunk.content;
            writeResponseChunk(response, {
              uuid,
              sources: [],
              type: "textResponseChunk",
              textResponse: chunk.content,
              close: false,
              error: false,
            });
          } else if (chunk.type === "usage" && chunk.usage) {
            stream.endMeasurement({
              prompt_tokens: chunk.usage.prompt_tokens || 0,
              completion_tokens: chunk.usage.completion_tokens || 0,
            });
          }
        }
      } catch (err) {
        writeResponseChunk(response, {
          uuid,
          sources: [],
          type: "abort",
          textResponse: null,
          close: true,
          error: `AgentCliLLM:streaming - could not stream chat. ${err?.message || err}`,
        });
        return resolve(fullText);
      } finally {
        response.removeListener("close", handleAbort);
      }

      if (reasoningText.length > 0) {
        writeResponseChunk(response, {
          uuid,
          sources: [],
          type: "textResponseChunk",
          textResponse: `</think>`,
          close: false,
          error: false,
        });
        fullText += `${reasoningText}</think>`;
        reasoningText = "";
      }

      writeResponseChunk(response, {
        uuid,
        sources,
        type: "textResponseChunk",
        textResponse: "",
        close: true,
        error: false,
      });

      stream.endMeasurement({
        completion_tokens: LLMPerformanceMonitor.countTokens(fullText),
      });
      resolve(fullText);
    });
  }

  async embedTextInput(textInput) {
    return await this.embedder.embedTextInput(textInput);
  }

  async embedChunks(textChunks = []) {
    return await this.embedder.embedChunks(textChunks);
  }

  async compressMessages(promptArgs = {}, rawHistory = []) {
    const { messageArrayCompressor } = require("../../helpers/chat");
    const messageArray = this.constructPrompt(promptArgs);
    return await messageArrayCompressor(this, messageArray, rawHistory);
  }
}

module.exports = { AgentCliLLM };
