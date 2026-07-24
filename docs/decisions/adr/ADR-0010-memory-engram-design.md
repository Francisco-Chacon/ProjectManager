# ADR-0010: Memory / Engram Service Design

## Context

The platform needs persistent memory across sessions (Engram-like). The specification requires 5 memory types (working, episodic, semantic, procedural, organizational), isolation by org/project/repo, and a full lifecycle (capture → classify → normalize → consolidate → approve → expire).

## Decision

Implement MemoryService as a NestJS injectable with 14 methods, a status state machine, and search via `searchText` (FTS) + pgvector (semantic).

**Key design choices:**
- Single `memories` table with `type` discriminator for all 5 memory types
- Status state machine with explicit transition map (8 states, 17 allowed transitions)
- `searchText` computed column for keyword FTS (always available)
- pgvector `embedding` column for semantic search via raw SQL (requires migration)
- Isolation: all queries filter by `organizationId` + `projectId`
- No `tags`, `taskId`, or `sessionId` columns (not in Prisma schema)
- Conflict detection scans type+title pairs for duplicates and source+version for staleness
- Consolidation merges conflicting memories content with `---` separator

## Consequences

**Positive:**
- Full lifecycle management without external dependencies
- State machine prevents invalid transitions
- Dual search (FTS + vector) provides graceful degradation

**Risks:**
- pgvector column is commented out in Prisma schema — migration must run separately
- No explicit memory_link for cross-references beyond AgentRun association
- `MemoryLink` table exists but is underutilized
