---
status: accepted
---

# Intentional Chat-Only Ingestion (No Passive Chat Auto-Extraction)

Knowledge Memory only ingests content when the user explicitly initiates learning inside Workspace Chat—via `/learn` (or `/remember`), a composer "Learn" toggle, or a "Remember this message" action on a specific chat message. We deliberately do not run passive background extraction across regular workspace chats.

## Considered Options

- **Automatic background extraction from all chats** (like `extract-memories` or Mem0): Rejected because passive scraping of exploratory, off-topic, or tentative chat messages pollutes the knowledge base with false positives and undermines trust.
- **Separate standalone Knowledge Inbox outside chat**: Deferred/avoided as primary entry so learning happens naturally inside the Workspace Chat workflow without context-switching.

## Consequences

- Every `Raw Input` has clear human intent and provenance tied to the active Workspace.
- Future contributors must not wire Knowledge Memory into the passive `extract-memories` polling loop.
