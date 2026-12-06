const { submitRawInput } = require("../../knowledgeMemory/ingestionPipeline");

async function learnKnowledge(
  workspace,
  message = "",
  msgUUID,
  user = null,
  _thread = null
) {
  const content = String(message || "")
    .replace(/^\/(learn|remember)\b\s*/i, "")
    .trim();

  if (!content) {
    return {
      uuid: msgUUID,
      type: "textResponse",
      textResponse:
        "Please provide the knowledge you want me to learn, e.g. `/learn Our API uses cursor pagination.`",
      sources: [],
      close: true,
      error: false,
      action: "knowledge_learn_empty",
    };
  }

  const { rawInput, run } = await submitRawInput({
    workspace,
    user,
    content,
    triggerType: "slash_learn",
  });

  return {
    uuid: msgUUID,
    type: "textResponse",
    textResponse: `Saved Raw Input (#${rawInput.id}) and started Knowledge Memory analysis (Run #${run.id}).`,
    sources: [],
    close: true,
    error: false,
    action: "knowledge_learn",
    knowledgeIngestionRunId: run.id,
    knowledgeRawInputId: rawInput.id,
  };
}

module.exports = {
  learnKnowledge,
};
