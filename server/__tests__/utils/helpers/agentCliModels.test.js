/* eslint-env jest */

jest.mock("../../../utils/AiProviders/agentCli/drivers", () => ({
  getCliDriver: jest.fn(),
}));

jest.mock("../../../models/systemSettings", () => ({
  SystemSettings: {
    getAgentCliModelsMap: jest.fn(),
    saveAgentCliModels: jest.fn(),
  },
}));

const { getCustomModels } = require("../../../utils/helpers/customModels");
const { getCliDriver } = require("../../../utils/AiProviders/agentCli/drivers");
const { SystemSettings } = require("../../../models/systemSettings");

const ORIGINAL_ENV = process.env;

describe("getCustomModels('agent-cli')", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    process.env.AGENT_CLI_TYPE = "agy";
    delete process.env.AGENT_CLI_PATH;
    jest.clearAllMocks();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("returns saved models from config without querying CLI when cache matches", async () => {
    const cachedModels = [
      { id: "gemini-3-pro", name: "Gemini 3 Pro" },
      { id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5" },
    ];
    SystemSettings.getAgentCliModelsMap.mockResolvedValue({
      agy: { models: cachedModels, cliPath: null },
    });
    const listModels = jest.fn();
    getCliDriver.mockReturnValue({ listModels });

    const result = await getCustomModels("agent-cli");

    expect(result).toEqual({ models: cachedModels, error: null });
    expect(listModels).not.toHaveBeenCalled();
    expect(SystemSettings.saveAgentCliModels).not.toHaveBeenCalled();
  });

  it("queries CLI once and persists models to config when cache is missing", async () => {
    const fetchedModels = [{ id: "gemini-3-pro", name: "Gemini 3 Pro" }];
    SystemSettings.getAgentCliModelsMap.mockResolvedValue({});
    SystemSettings.saveAgentCliModels.mockResolvedValue(true);
    const listModels = jest
      .fn()
      .mockResolvedValue({ models: fetchedModels, error: null });
    getCliDriver.mockReturnValue({ listModels });

    const result = await getCustomModels("agent-cli");

    expect(result).toEqual({ models: fetchedModels, error: null });
    expect(listModels).toHaveBeenCalledWith(null);
    expect(SystemSettings.saveAgentCliModels).toHaveBeenCalledWith(
      "agy",
      fetchedModels,
      null
    );
  });

  it("queries CLI and updates config when options.refresh is true", async () => {
    const updatedModels = [
      { id: "gemini-3-pro", name: "Gemini 3 Pro" },
      { id: "gpt-5", name: "GPT-5" },
    ];
    SystemSettings.getAgentCliModelsMap.mockResolvedValue({
      agy: {
        models: [{ id: "gemini-3-pro", name: "Gemini 3 Pro" }],
        cliPath: null,
      },
    });
    SystemSettings.saveAgentCliModels.mockResolvedValue(true);
    const listModels = jest
      .fn()
      .mockResolvedValue({ models: updatedModels, error: null });
    getCliDriver.mockReturnValue({ listModels });

    const result = await getCustomModels("agent-cli", null, null, {
      cliType: "agy",
      refresh: true,
    });

    expect(result).toEqual({ models: updatedModels, error: null });
    expect(listModels).toHaveBeenCalledWith(null);
    expect(SystemSettings.saveAgentCliModels).toHaveBeenCalledWith(
      "agy",
      updatedModels,
      null
    );
  });

  it("re-queries CLI when configured cliPath differs from cached cliPath", async () => {
    process.env.AGENT_CLI_PATH = "/custom/bin/agy";
    const newModels = [{ id: "custom-model", name: "Custom Model" }];
    SystemSettings.getAgentCliModelsMap.mockResolvedValue({
      agy: {
        models: [{ id: "old-model", name: "Old Model" }],
        cliPath: null,
      },
    });
    SystemSettings.saveAgentCliModels.mockResolvedValue(true);
    const listModels = jest
      .fn()
      .mockResolvedValue({ models: newModels, error: null });
    getCliDriver.mockReturnValue({ listModels });

    const result = await getCustomModels("agent-cli");

    expect(result).toEqual({ models: newModels, error: null });
    expect(listModels).toHaveBeenCalledWith("/custom/bin/agy");
    expect(SystemSettings.saveAgentCliModels).toHaveBeenCalledWith(
      "agy",
      newModels,
      "/custom/bin/agy"
    );
  });

  it("does not overwrite saved config when CLI refresh fails", async () => {
    SystemSettings.getAgentCliModelsMap.mockResolvedValue({
      agy: {
        models: [{ id: "gemini-3-pro", name: "Gemini 3 Pro" }],
        cliPath: null,
      },
    });
    const listModels = jest
      .fn()
      .mockResolvedValue({ models: [], error: "Not signed in" });
    getCliDriver.mockReturnValue({ listModels });

    const result = await getCustomModels("agent-cli", null, null, {
      cliType: "agy",
      refresh: true,
    });

    expect(result).toEqual({ models: [], error: "Not signed in" });
    expect(SystemSettings.saveAgentCliModels).not.toHaveBeenCalled();
  });
});
