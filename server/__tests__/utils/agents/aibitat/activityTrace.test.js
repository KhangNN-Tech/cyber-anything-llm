const AIbitat = require("../../../../utils/agents/aibitat");
const {
  ActivityTraceRecorder,
  sanitizeToolArgs,
  formatToolResultPreview,
  extractTurnReasoning,
} = require("../../../../utils/agents/aibitat/utils/activityTrace");
const {
  convertToChatHistory,
} = require("../../../../utils/helpers/chat/responses");
const UnTooled = require("../../../../utils/agents/aibitat/providers/helpers/untooled");

describe("ActivityTraceRecorder and helpers", () => {
  test("sanitizeToolArgs strips base64 images and truncates long strings", () => {
    const longText = "a".repeat(600);
    const sanitized = sanitizeToolArgs({
      url: "https://example.com",
      image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA",
      payload: longText,
      nested: { ok: true, count: 3 },
    });

    expect(sanitized.url).toBe("https://example.com");
    expect(sanitized.image).toBe("[image data]");
    expect(sanitized.payload.length).toBeLessThan(410);
    expect(sanitized.payload.endsWith("…")).toBe(true);
    expect(sanitized.nested).toEqual({ ok: true, count: 3 });
  });

  test("formatToolResultPreview cleans base64 data and truncates", () => {
    const preview = formatToolResultPreview({
      summary: "ok",
      img: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    });
    expect(preview).toContain("[image data]");
    expect(preview).toContain('"summary": "ok"');
  });

  test("extractTurnReasoning reads explicit reasoningText or <think> tags", () => {
    expect(
      extractTurnReasoning({ reasoningText: "<think>Step 1</think>" })
    ).toBe("Step 1");
    expect(
      extractTurnReasoning({
        textResponse: "<think>Thinking deeply</think>\nFinal answer",
      })
    ).toBe("Thinking deeply");
    expect(extractTurnReasoning({ textResponse: "Plain answer" })).toBe("");
  });

  test("ActivityTraceRecorder tracks thoughts, tools, and statuses in order", () => {
    const recorder = new ActivityTraceRecorder();
    recorder.reset();
    recorder.addThought({
      id: "t1",
      content: "Analyzing request",
      startedAt: 1000,
      endedAt: 1500,
    });
    const tool = recorder.startTool({
      id: "tool-1",
      toolName: "web-scraping",
      caller: "agent",
      arguments: { url: "https://example.com" },
      startedAt: 1600,
    });
    expect(tool.status).toBe("running");

    recorder.finishTool("tool-1", {
      result: "Scraped 500 bytes",
      endedAt: 2100,
    });
    recorder.addStatus({ content: "Done" });

    const trace = recorder.getTrace();
    expect(trace).toHaveLength(3);
    expect(trace[0]).toMatchObject({
      id: "t1",
      kind: "thought",
      content: "Analyzing request",
      durationMs: 500,
      status: "complete",
    });
    expect(trace[1]).toMatchObject({
      id: "tool-1",
      kind: "tool",
      toolName: "web-scraping",
      status: "complete",
      durationMs: 500,
      resultPreview: "Scraped 500 bytes",
    });
    expect(trace[2]).toMatchObject({
      kind: "status",
      content: "Done",
    });
  });
});

describe("AIbitat activity trace integration", () => {
  test("records thoughts and tool calls across handleAsyncExecution turns", async () => {
    const emitted = [];
    const aibitat = new AIbitat({ provider: "openai", model: "gpt-4o" });
    aibitat.socket = {
      send: (type, data) => emitted.push({ type, data }),
    };

    const streamMock = jest
      .fn()
      .mockResolvedValueOnce({
        uuid: "turn-1",
        reasoningText: "Need to check docs first",
        functionCall: {
          name: "lookup-docs",
          arguments: { query: "thinking ui" },
        },
      })
      .mockResolvedValueOnce({
        uuid: "turn-2",
        reasoningText: "Synthesizing answer",
        textResponse: "Here is the answer.",
        functionCall: null,
      });

    aibitat.providerInstance = {
      model: "gpt-4o",
      isModelLoaded: jest.fn().mockResolvedValue(true),
      stream: streamMock,
      resetCumulativeUsage: jest.fn(),
      getCumulativeUsage: jest.fn().mockReturnValue({}),
    };

    aibitat.function({
      name: "lookup-docs",
      description: "Look up docs",
      parameters: { type: "object", properties: {} },
      handler: jest.fn().mockResolvedValue("Found 3 matching docs."),
    });

    const result = await aibitat.handleAsyncExecution(
      [{ role: "user", content: "hi" }],
      [{ name: "lookup-docs" }],
      "agent"
    );

    expect(result).toBe("Here is the answer.");

    const trace = aibitat.getActivityTrace();
    expect(trace).toHaveLength(3);
    expect(trace[0]).toMatchObject({
      id: "turn-1:thought",
      kind: "thought",
      content: "Need to check docs first",
    });
    expect(trace[1]).toMatchObject({
      id: "turn-1:tool_call_invocation",
      kind: "tool",
      toolName: "lookup-docs",
      arguments: { query: "thinking ui" },
      resultPreview: "Found 3 matching docs.",
      status: "complete",
    });
    expect(trace[2]).toMatchObject({
      id: "turn-2:thought",
      kind: "thought",
      content: "Synthesizing answer",
    });

    const toolEvents = emitted
      .filter(
        (e) =>
          e.type === "reportStreamEvent" &&
          e.data?.type === "toolCallStatus"
      )
      .map((e) => e.data);
    expect(toolEvents).toHaveLength(2);
    expect(toolEvents[0].status).toBe("running");
    expect(toolEvents[1].status).toBe("complete");
    expect(toolEvents[1].resultPreview).toBe("Found 3 matching docs.");
  });

  test("records error status when a tool throws during handleAsyncExecution", async () => {
    const emitted = [];
    const aibitat = new AIbitat({ provider: "openai", model: "gpt-4o" });
    aibitat.socket = {
      send: (type, data) => emitted.push({ type, data }),
    };

    aibitat.providerInstance = {
      model: "gpt-4o",
      isModelLoaded: jest.fn().mockResolvedValue(true),
      stream: jest.fn().mockResolvedValueOnce({
        uuid: "turn-err",
        functionCall: { name: "failing-tool", arguments: { id: 1 } },
      }),
      resetCumulativeUsage: jest.fn(),
      getCumulativeUsage: jest.fn().mockReturnValue({}),
    };

    aibitat.function({
      name: "failing-tool",
      description: "Fails",
      parameters: { type: "object", properties: {} },
      handler: jest.fn().mockRejectedValue(new Error("Boom")),
    });

    await expect(
      aibitat.handleAsyncExecution(
        [{ role: "user", content: "hi" }],
        [{ name: "failing-tool" }],
        "agent"
      )
    ).rejects.toThrow("Boom");

    const trace = aibitat.getActivityTrace();
    expect(trace).toHaveLength(1);
    expect(trace[0]).toMatchObject({
      kind: "tool",
      toolName: "failing-tool",
      status: "error",
      error: "Boom",
    });
  });
});

describe("UnTooled streaming reasoning and tool calls", () => {
  test("streams reasoning tokens via agentThoughtChunk and suppresses raw JSON status spam", async () => {
    const untooled = new UnTooled();
    untooled.providerLog = jest.fn();
    untooled.watchTokenLimit = jest.fn();
    untooled.formatMessageWithAttachments = (m) => m;

    const events = [];
    const chunks = [
      { choices: [{ delta: { reasoning_content: "Let me think" } }] },
      { choices: [{ delta: { reasoning_content: " about tools." } }] },
      { choices: [{ delta: { content: '{"name":"web-scraping",' } }] },
      { choices: [{ delta: { content: '"arguments":{"url":"https://a.com"}}' } }] },
    ];

    async function* fakeStream() {
      for (const c of chunks) yield c;
    }

    const res = await untooled.stream(
      [{ role: "user", content: "check a.com" }],
      [
        {
          name: "web-scraping",
          description: "Scrape",
          parameters: { properties: { url: { type: "string" } }, required: ["url"] },
        },
      ],
      async () => fakeStream(),
      (_type, payload) => events.push(payload)
    );

    expect(res.functionCall).toEqual({
      name: "web-scraping",
      arguments: { url: "https://a.com" },
    });
    expect(res.reasoningText).toBe("Let me think about tools.");

    const thoughtChunks = events
      .filter((e) => e.type === "agentThoughtChunk")
      .map((e) => e.content);
    expect(thoughtChunks.join("")).toBe("Let me think about tools.");

    // Raw JSON tool-call chunks must not be emitted as statusResponse
    const statusTexts = events
      .filter((e) => e.type === "statusResponse")
      .map((e) => e.content);
    expect(statusTexts.join("")).not.toContain('"arguments"');

    const toolInvocation = events.find((e) => e.type === "toolCallInvocation");
    expect(toolInvocation).toMatchObject({
      toolName: "web-scraping",
      status: "preparing",
    });
  });
});

describe("convertToChatHistory activityTrace persistence", () => {
  test("forwards persisted activityTrace onto assistant messages", () => {
    const history = convertToChatHistory([
      {
        id: 42,
        prompt: "Search docs",
        createdAt: new Date("2026-12-06T00:00:00Z"),
        response: JSON.stringify({
          text: "Found it.",
          sources: [],
          type: "chat",
          activityTrace: [
            { id: "t1", kind: "thought", content: "Thinking...", durationMs: 400 },
            { id: "tool1", kind: "tool", toolName: "rag-memory", status: "complete", durationMs: 250 },
          ],
        }),
      },
    ]);

    expect(history).toHaveLength(2);
    expect(history[1].activityTrace).toHaveLength(2);
    expect(history[1].activityTrace[1].toolName).toBe("rag-memory");
  });
});
