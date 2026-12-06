/* eslint-env jest */
const { EventEmitter } = require("events");
const { PassThrough } = require("stream");

jest.mock("child_process", () => ({
  spawn: jest.fn(),
  execFile: jest.fn(),
}));

const { spawn } = require("child_process");
const {
  AgyCliDriver,
} = require("../../../utils/AiProviders/agentCli/drivers/agy");
const {
  CodexCliDriver,
} = require("../../../utils/AiProviders/agentCli/drivers/codex");

function createFakeProcess() {
  const proc = new EventEmitter();
  proc.stdin = new PassThrough();
  proc.stdout = new PassThrough();
  proc.stderr = new PassThrough();
  proc.exitCode = null;
  proc.killed = false;
  proc.kill = jest.fn(() => {
    proc.killed = true;
    proc.exitCode = 0;
    proc.stdout.end();
    proc.emit("exit", 0);
  });
  return proc;
}

describe("Agent CLI readiness & warmUp", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("reports offline when agy binary cannot be detected", async () => {
    const driver = new AgyCliDriver();
    jest.spyOn(driver, "detectPath").mockReturnValue(null);

    expect(driver.getReadinessStatus()).toMatchObject({
      cliType: "agy",
      installed: false,
      warm: false,
      status: "offline",
    });

    const warmResult = await driver.warmUp();
    expect(warmResult).toMatchObject({
      installed: false,
      warm: false,
      status: "offline",
    });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("transitions idle -> ready on warmUp and deduplicates concurrent warmUps", async () => {
    const driver = new AgyCliDriver();
    jest.spyOn(driver, "detectPath").mockReturnValue("/usr/local/bin/agy");

    const proc = createFakeProcess();
    spawn.mockReturnValue(proc);

    expect(driver.getReadinessStatus({ model: "gemini-3-pro" })).toMatchObject({
      installed: true,
      warm: false,
      warming: false,
      status: "idle",
    });

    const p1 = driver.warmUp({ model: "gemini-3-pro" });
    const p2 = driver.warmUp({ model: "gemini-3-pro" });

    expect(driver.getReadinessStatus({ model: "gemini-3-pro" })).toMatchObject({
      installed: true,
      warm: false,
      warming: true,
      status: "warming",
    });

    proc.stdout.write(
      JSON.stringify({ event: "init", conversation_id: "conv-1" }) + "\n"
    );

    const [res1, res2] = await Promise.all([p1, p2]);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(res1).toMatchObject({ warm: true, warming: false, status: "ready" });
    expect(res2).toMatchObject({ warm: true, warming: false, status: "ready" });

    driver.persistentSession?.terminate();
  });

  it("queues runPrompt behind an in-flight warmUp and reuses the warmed session", async () => {
    const driver = new AgyCliDriver();
    jest.spyOn(driver, "detectPath").mockReturnValue("/usr/local/bin/agy");

    const proc = createFakeProcess();
    const writtenLines = [];
    proc.stdin.on("data", (chunk) => {
      writtenLines.push(chunk.toString("utf8"));
    });
    spawn.mockReturnValue(proc);

    const warmPromise = driver.warmUp({ model: "gemini-3-pro" });
    const promptPromise = driver.runPrompt({
      prompt: "Hello",
      model: "gemini-3-pro",
    });

    // Emit init once warmUp is waiting
    proc.stdout.write(
      JSON.stringify({ event: "init", conversation_id: "conv-2" }) + "\n"
    );
    await warmPromise;

    // Wait microtask so queued runPrompt writes to stdin
    await new Promise((r) => setTimeout(r, 10));
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(writtenLines.join("")).toContain('"Hello"');

    proc.stdout.write(
      JSON.stringify({
        event: "result",
        result: { status: "OK", response: "Hi there!", usage: {} },
      }) + "\n"
    );

    const output = await promptPromise;
    expect(output.text).toBe("Hi there!");

    driver.persistentSession?.terminate();
  });

  it("rejects immediately without spawning if signal aborts while queued behind warmUp", async () => {
    const driver = new AgyCliDriver();
    jest.spyOn(driver, "detectPath").mockReturnValue("/usr/local/bin/agy");

    const proc = createFakeProcess();
    spawn.mockReturnValue(proc);

    const warmPromise = driver.warmUp({ model: "gemini-3-pro" });
    const ac = new AbortController();
    const promptPromise = driver.runPrompt({
      prompt: "Should abort",
      model: "gemini-3-pro",
      signal: ac.signal,
    });

    ac.abort();
    proc.stdout.write(
      JSON.stringify({ event: "init", conversation_id: "conv-3" }) + "\n"
    );
    await warmPromise;

    await expect(promptPromise).rejects.toThrow("Request aborted.");
    expect(spawn).toHaveBeenCalledTimes(1);

    driver.persistentSession?.terminate();
  });

  it("surfaces auth error when CLI returns an error event during warmUp", async () => {
    const driver = new AgyCliDriver();
    jest.spyOn(driver, "detectPath").mockReturnValue("/usr/local/bin/agy");

    const proc = createFakeProcess();
    spawn.mockReturnValue(proc);

    const warmPromise = driver.warmUp({ model: "gemini-3-pro" });
    proc.stdout.write(
      JSON.stringify({
        event: "result",
        result: { status: "ERROR", error: "Please sign in first" },
      }) + "\n"
    );

    const res = await warmPromise;
    expect(res.status).toBe("error");
    expect(res.warm).toBe(false);
    expect(res.error).toContain("not authenticated");
  });

  it("reports Codex CLI readiness based on binary detection", async () => {
    const codex = new CodexCliDriver();
    const detectSpy = jest.spyOn(codex, "detectPath").mockReturnValue(null);
    expect(codex.getReadinessStatus()).toMatchObject({
      cliType: "codex",
      installed: false,
      status: "offline",
    });

    detectSpy.mockReturnValue("/usr/local/bin/codex");
    expect(await codex.warmUp()).toMatchObject({
      cliType: "codex",
      installed: true,
      warm: true,
      status: "ready",
    });
  });
});
