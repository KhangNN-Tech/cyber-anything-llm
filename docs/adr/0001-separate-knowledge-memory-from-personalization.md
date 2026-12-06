---
status: accepted
---

# Separate Knowledge Memory from Personalization Memory

Cyber AnythingLLM already includes a `memories` table for lightweight user personalization (capped at 5 global and 20 workspace strings, auto-extracted via a periodic Bree job). We keep Knowledge Memory as a completely separate Workspace-scoped subsystem with its own schema, lifecycle, Relationships, and Review Queue, while upgrading `@agent`'s `rag-memory` plugin to read from and propose changes to Knowledge Memory instead of appending unstructured `agent-memory.txt` chunks into the Vector DB.

## Considered Options

- **Extend existing `memories` table**: Rejected because Personalization Memory is user-scoped, capped, flat text with automatic silent overwrites—fundamentally incompatible with shared Workspace knowledge, immutable Raw Inputs, Evolution lineage, and human Review Queues.
- **Replace Personalization Memory entirely**: Rejected so users who rely on lightweight personal preferences ("keep answers concise") are unaffected and can toggle Personalization independently.

## Consequences

- Two distinct memory concepts exist in the codebase (`Personalization Memory` vs `Knowledge Memory`); `GLOSSARY.md` enforces strict naming separation.
- Both can inject into Workspace chat prompts independently, with `CONFIRMED` Materials taking authority over outdated RAG documents.
