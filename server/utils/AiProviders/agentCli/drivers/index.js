const { AgyCliDriver } = require("./agy");
const { CodexCliDriver } = require("./codex");

const DRIVERS = {
  agy: new AgyCliDriver(),
  codex: new CodexCliDriver(),
};

/**
 * Returns a registered CLI driver by type.
 * @param {string} cliType
 * @returns {AgyCliDriver | CodexCliDriver}
 */
function getCliDriver(cliType = "agy") {
  const key = String(cliType || "agy").toLowerCase().trim();
  const driver = DRIVERS[key];
  if (!driver) {
    throw new Error(
      `Unsupported AI Agent CLI type "${cliType}". Supported types: ${Object.keys(DRIVERS).join(", ")}`
    );
  }
  return driver;
}

/**
 * Detects installation status, path, and version for all registered CLI agents.
 * @param {Record<string, string>} customPaths
 */
async function detectAllCliAgents(customPaths = {}) {
  const results = await Promise.all(
    Object.values(DRIVERS).map((driver) =>
      driver.checkStatus(customPaths[driver.id] || null)
    )
  );
  return results;
}

module.exports = {
  DRIVERS,
  getCliDriver,
  detectAllCliAgents,
};
