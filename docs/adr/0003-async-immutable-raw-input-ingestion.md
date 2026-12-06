---
status: accepted
---

# Immutable Raw Input First with Asynchronous Ingestion Pipeline

When a user triggers learning, the system synchronously persists the verbatim `Raw Input` (with a SHA-256 content hash) before invoking any LLM, then executes semantic decomposition, candidate retrieval, deduplication, relationship detection, and evolution checks asynchronously. Ingestion progress and resulting cards (created Materials, reinforced duplicates, or Review Queue items) stream/update directly beneath the chat entry, with safe idempotent retry on failure.

## Considered Options

- **Synchronous in-request ingestion**: Rejected because providers such as `AgentCli` (`agy`) serialize turns on a single warm session, can take 15–60s per analysis call, and rely on prompt-based JSON extraction rather than native structured output—blocking chat and risking lost user input on timeouts or quota errors.

## Consequences

- User input is never lost on network, quota, timeout, or JSON parsing failures.
- Ingestion runs must be tracked as first-class records so retries never produce duplicate Materials.
- LLM analysis outputs must pass strict schema validation (with repair/retry fallback) because `AgentCli` does not support native JSON schema enforcement.
