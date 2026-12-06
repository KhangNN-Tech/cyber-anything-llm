---
status: accepted
---

# Isolated Vector Namespace and SQLite FTS5 Hybrid Retrieval for Knowledge Memory

Material embeddings are stored in a dedicated Vector DB namespace (`km_ws_<workspaceId>`) completely isolated from the Workspace's RAG document namespace (`workspace.slug`), paired with a SQLite FTS5 full-text index (with Vietnamese diacritic folding) maintained alongside Prisma tables.

## Considered Options

- **Store Material embeddings in the Workspace's existing RAG namespace (`workspace.slug`)**: Rejected because document re-embedding or workspace vector resets would destroy Material embeddings, and `SUPERSEDED`/`REJECTED` Materials would leak into ordinary RAG similarity searches.
- **Keyword-only SQLite FTS5 (no embeddings)**: Rejected because Cyber AnythingLLM already bundles `LanceDB` and `NativeEmbedder`, enabling stronger semantic duplicate detection and associative recall with zero new dependencies.

## Consequences

- Ordinary RAG searches never return `SUPERSEDED`, `REJECTED`, or archived Materials.
- Knowledge Memory retrieval combines FTS5 lexical hits, isolated vector similarity hits, Salience/Decay ranking, and 1-hop Relationship graph expansion in a dedicated Recall Service.
- Because Prisma does not manage SQLite `VIRTUAL TABLE ... USING fts5` natively, the FTS5 index is created and maintained via raw SQL migration/bootstrap helpers inside the Knowledge Memory storage layer.
