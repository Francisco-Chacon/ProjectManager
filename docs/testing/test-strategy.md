# Testing Strategy

## Test Pyramid

```
        ╱╲
       ╱ E2E ╲
      ╱ (Playwright) ╲
     ╱────────────────╲
    ╱  Integration      ╲
   ╱   (Supertest + TC)   ╲
  ╱────────────────────────╲
 ╱    Unit (Jest/Vitest)    ╲  ← We are here (362 tests)
╱────────────────────────────╲
```

## Current Coverage (362 tests)

### Unit Tests (core)

| Suite | Tests | Scope |
|---|---|---|
| Cross-org security | 23 | Permission isolation between organizations |
| AI / requirements | 36 | Requirement generation, budget checks, safety |
| Memory (Engram) | 37 | Full lifecycle: capture → classify → approve → expire |
| RAG / hybrid search | 50 | FTS + vector + filters + reranking |
| GitHub flow | 75 | Branch, commit, PR, permissions, stop conditions |
| Components (Anexo B) | 87 | Graphify, MCP, Hermes, Pi, SkillOpt, sandbox |
| Benchmark (Anexo B) | 87 | Quality, cost, latency benchmarks |

### Typecheck

| Scope | Result |
|---|---|
| 18 packages | 0 errors |

### Missing Coverage

| Area | Status | Priority |
|---|---|---|
| E2E (Playwright) | NOT IMPLEMENTED | High |
| BullMQ workers integration | TEST PLAN DEFINED | High |
| Docker sandbox real execution | NOT TESTED | High |
| Frontend component tests | NOT IMPLEMENTED | Medium |
| WCAG accessibility audit | NOT EXECUTED | Medium |
| Backup/restore procedure | NOT TESTED | Medium |
| Gitleaks / Semgrep / Trivy | CONFIGURED IN CI | Low |

## Tools

| Layer | Tool | When |
|---|---|---|
| Unit | Jest (backend), Vitest (frontend) | Every commit |
| API integration | Jest + Supertest + Testcontainers | PR pipeline |
| E2E | Playwright | Staging deploy |
| Static analysis | Semgrep | CI |
| Secret detection | Gitleaks | CI pre-commit |
| Container scan | Trivy | CI |
| SBOM | Syft | CI release |
| Contract | OpenAPI + shared Zod schemas | PR review |

## Running Tests

```bash
# All tests
pnpm test

# Single package
pnpm --filter api-orchestrator test

# Watch mode
pnpm --filter api-orchestrator test -- --watch

# Specific suite
pnpm --filter api-orchestrator test -- --testPathPattern=cross-org

# Typecheck only
pnpm typecheck
```

## Acceptance Criteria

Every feature requires:
1. Test that exercises the happy path
2. Test that exercises rejection/error path
3. Test that exercises cross-org isolation (if applicable)
4. Test that exercises idempotency (if applicable)
5. No regression in existing tests

## Reporting

Tests that exist but are not executed must be reported as **NO EJECUTADA**.
