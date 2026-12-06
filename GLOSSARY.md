# Knowledge Memory

Workspace-scoped cognitive knowledge management inside Cyber AnythingLLM that captures, links, evolves, and retrieves verified knowledge over time.

## Language

### Core Entities

**Workspace**:
An isolated knowledge boundary that owns its own Materials, Raw Inputs, Relationships, and Review Queue; knowledge never crosses between Workspaces.
_Avoid_: Project, folder, namespace

**Raw Input**:
The verbatim, immutable source text intentionally submitted by a user before AI analysis.
_Avoid_: Prompt, chat log, transcript, note

**Material**:
An atomic, self-contained unit of knowledge with a stable identifier (`MAT-XXXXXXXX`), an optional Material Status, and a Material Kind, traceable back to one or more Raw Inputs.
_Avoid_: Fact, chunk, snippet, note, document, memory item

**Material Status**:
The lifecycle state of a Material—`IDEA`, `PROPOSED`, `CONFIRMED`, `SUPERSEDED`, or `REJECTED` (or unset for neutral records)—governing whether it is active knowledge or historical record.
_Avoid_: Tag, stage, flag

**Material Kind**:
The semantic category of a Material: `fact`, `decision`, `concept`, `procedure`, `lesson`, or `requirement`.
_Avoid_: Type, label, category

**Relationship**:
A typed, directed link between two Materials (`RELATED_TO`, `EXTENDS`, `SUPERSEDES`, `CONTRADICTS`, `DEPENDS_ON`, `SUPPORTS`, `SOLVES`) that explicitly distinguishes AI-inferred links from human-confirmed links.
_Avoid_: Edge, link, connection, reference

**Pending Action**:
A proposed change to existing or confirmed knowledge—such as resolving a contradiction, superseding a Material, merging an uncertain duplicate, or confirming a Material—that awaits explicit human decision.
_Avoid_: Notification, task, approval request

**Review Queue**:
The ordered backlog of Pending Actions within a Workspace awaiting human approval or rejection.
_Avoid_: Inbox, moderation queue, pending list

**Personalization Memory**:
Cyber AnythingLLM's separate, lightweight memory of user communication preferences; distinct from and independent of Workspace Knowledge Memory.
_Avoid_: Knowledge Memory, Material

### Knowledge Dynamics

**Evolution**:
A genuine change in knowledge over time where a newer Material replaces an older one (`SUPERSEDES`) while preserving the historical lineage.
_Avoid_: Overwrite, edit, update

**Correction**:
A fix to an inaccurate or mistyped record that keeps the same Material identity and records the prior text as a Revision.
_Avoid_: Evolution, overwrite

**Revision**:
An immutable historical snapshot of a Material's content captured before a Correction or manual edit.
_Avoid_: Version, backup, diff

**Salience**:
The current retrieval priority of a Material, strengthened by repeated reinforcement and gradually reduced when unused over time without deleting the Material.
_Avoid_: Weight, score, rank, decay

**Decay Floor**:
The minimum Salience preserved for `CONFIRMED` or pinned Materials so foundational knowledge never fades out solely due to disuse.
_Avoid_: Pin weight, minimum score

### Retrieval & Grounding

**Associative Recall**:
Retrieving directly matching Materials together with connected Materials across Relationships so responses preserve causal and conceptual context.
_Avoid_: Graph RAG, neighbor fetch

**Historical Recall**:
Expanding retrieval to include `SUPERSEDED` and `REJECTED` Materials when answering questions about past decisions, changes, or abandoned alternatives.
_Avoid_: Archive search, audit lookup

**Memory Grounding**:
Distinguishing `STORED` knowledge (cited by exact Material ID), `INFERRED` connections, and `PROPOSED` ideas in AI responses so unverified claims are never presented as confirmed knowledge.
_Avoid_: Citation, hallucination check
