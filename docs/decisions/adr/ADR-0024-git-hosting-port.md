# ADR-0024: Abstracción de Git Hosting — GitHostingPort con soporte GitHub + Forgejo

## Contexto

La especificación del sistema menciona exclusivamente GitHub como plataforma de hosting Git (Sección 12). Sin embargo, el principio arquitectónico de "intercambiabilidad de proveedores" (RF-07, sección 3) y el patrón Port/Adapter ya implementado (`GitHubPort`) permiten soportar múltiples proveedores con costo marginal.

El ADR-0008 (GitHub App) ya contemplaba en su línea 325 el futuro renombramiento a `GitHostingPort`.

Forgejo es un Git forge auto-hospedado, fork comunitario de Gitea, licencia GPL 3.0, mantenido por Codeberg e.V., ideal para escenarios on-premise o air-gapped donde ningún dato (código, modelo, contexto) debe salir de la infraestructura del cliente.

## Problema

Necesitamos soportar múltiples plataformas de hosting Git sin duplicar lógica de negocio, romper compatibilidad con el código existente, ni forzar a todos los clientes a usar un solo proveedor.

## Decisión

### Renombrar GitHubPort → GitHostingPort con aliases backward-compatible

| Antes | Después | Backward compat |
|---|---|---|
| `GitHubPort` (interface) | `GitHostingPort` (interface) | `type GitHubPort = GitHostingPort` |
| `OctokitAdapter` (class) | `GitHubAdapter` (class) | `const OctokitAdapter = GitHubAdapter` |
| `GITHUB_PORT_TOKEN` | `GIT_HOSTING_PORT_TOKEN` | `export const GITHUB_PORT_TOKEN = GIT_HOSTING_PORT_TOKEN` |
| `createMockGitHubPort()` | `createMockGitHostingPort()` | `export const createMockGitHubPort = createMockGitHostingPort` |

### Mantener tipos sin cambios

`PullRequestInfo`, `BranchInfo`, `CommitInfo`, `IssueInfo`, etc. permanecen idénticos — Forgejo usa la misma terminología "Pull Request" que GitHub.

### Crear ForgejoAdapter implementando GitHostingPort

Nuevo paquete `@inverai/forgejo-adapter` que implementa los 10 métodos de `GitHostingPort` usando la REST API de Forgejo (compatible con Gitea).

### Selección de adapter por repositorio

El campo `Repository.platform` (ya existente en el schema de Prisma, default `"github"`) determina qué adapter se usa:

```typescript
// TaskOrchestratorService.getGitHosting()
const platform = repository?.platform || "github";
if (platform === "forgejo") return forgejoAdapter;
return githubAdapter; // default
```

### ForgejoAdapter: endpoints utilizados

| Método | Endpoint Forgejo |
|---|---|
| `getBranchSha` | `GET /api/v1/repos/{owner}/{repo}/git/refs/heads/{branch}` |
| `createBranch` | `POST /api/v1/repos/{owner}/{repo}/git/refs` |
| `createCommit` | `POST .../git/blobs` → `POST .../git/trees` → `POST .../git/commits` → `PATCH .../git/refs/heads/{branch}` |
| `createPullRequest` | `POST /api/v1/repos/{owner}/{repo}/pulls` |
| `getPullRequest` | `GET /api/v1/repos/{owner}/{repo}/pulls/{index}` |
| `createIssue` | `POST /api/v1/repos/{owner}/{repo}/issues` |
| `getIssue` | `GET /api/v1/repos/{owner}/{repo}/issues/{index}` |
| `createComment` | `POST /api/v1/repos/{owner}/{repo}/issues/{index}/comments` |
| `getChecksStatus` | `GET /api/v1/repos/{owner}/{repo}/commits/{sha}/status` |
| `cloneRepository` | HTTPS URL con token embebido |

### Configuración

Variables de entorno nuevas:
```
FORGEJO_URL=https://git.tudominio.com
FORGEJO_TOKEN=personal-access-token
```

### Archivos modificados

| Archivo | Cambio |
|---|---|
| `packages/contracts/src/github.port.ts` | `GitHubPort` → `GitHostingPort`, alias backward-compat |
| `packages/contracts/src/index.ts` | Exportar `GitHostingPort`, `GitHostingProvider` |
| `packages/contracts/tsconfig.json` | Fix `emitDeclaration` → `declaration` (bug preexistente) |
| `packages/github-adapter/src/octokit.adapter.ts` | `OctokitAdapter` → `GitHubAdapter`, alias |
| `packages/github-adapter/src/index.ts` | Nuevas exportaciones |
| `packages/testing/src/mocks.ts` | `createMockGitHostingPort` con alias |
| `packages/testing/src/index.ts` | Export de nuevo mock |
| `packages/domain/src/entities/repository.ts` | Campo `platform: GitHostingProvider` |
| `apps/api-orchestrator/src/.../task-orchestrator.service.ts` | `getGitHosting()` con selección por plataforma |
| `apps/api-orchestrator/src/.../task-orchestrator.module.ts` | Provider agnóstico `GitHostingPortProvider` |
| `apps/api-orchestrator/src/.../task-orchestrator.service.spec.ts` | Actualizar imports y tokens |
| `apps/api-orchestrator/package.json` | Dependencia `@inverai/forgejo-adapter` |
| `.env.example` | Variables FORGEJO_URL, FORGEJO_TOKEN |
| **Nuevo:** `packages/forgejo-adapter/` | Paquete completo con `ForgejoAdapter` |

## Consecuencias

- **Positivo**: cualquier repositorio puede elegir GitHub o Forgejo sin cambiar lógica de negocio
- **Positivo**: clientes on-premise pueden usar Forgejo para mantener datos dentro de su infraestructura
- **Positivo**: backward-compatible — todo el código existente que use `GitHubPort` o `OctokitAdapter` sigue funcionando
- **Positivo**: el campo `platform` ya existía en el schema de Prisma (default `"github"`)
- **Negativo**: el ForgejoAdapter depende de la disponibilidad de los endpoints de la REST API de Forgejo/Gitea, que pueden variar entre versiones
- **Negativo**: la autenticación de Forgejo usa tokens estáticos (sin GitHub App, sin rotación automática), lo cual requiere gestión manual

## Alternativas consideradas

1. **Solo GitHub** — bloquea escenarios on-premise, va contra el principio de intercambiabilidad
2. **Ports separados (GitHubPort + ForgejoPort)** — duplica lógica, requiere dos code paths en el orquestador
3. **Abstraer a GitHostingPort ahora** (ELEGIDA) — mínimo cambio, máximo alcance futuro

## Migración

- GitHub sigue siendo el provider por defecto (campo `platform` en repositorios mantiene default `"github"`)
- Para usar Forgejo: configurar `FORGEJO_URL` y `FORGEJO_TOKEN`, luego asignar `platform = "forgejo"` al repositorio
- No se requiere migración de datos — el campo `platform` ya existe

## Rollback

- Eliminar `@inverai/forgejo-adapter` de las dependencias de api-orchestrator
- Eliminar `packages/forgejo-adapter/`
- El resto de los cambios (renombres con aliases) no requieren rollback — son mejoras arquitectónicas
