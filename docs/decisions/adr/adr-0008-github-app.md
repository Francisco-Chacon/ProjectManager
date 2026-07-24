# ADR-0008: Integración con GitHub App

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Especialista en Seguridad, Product Owner Técnico

## Contexto

La plataforma InverAI automatiza flujos de desarrollo que requieren interacción con repositorios GitHub:

- Leer contenido y metadatos de repositorios autorizados.
- Crear ramas de trabajo para tareas de agentes.
- Realizar commits en ramas de trabajo (nunca en ramas protegidas).
- Leer y crear issues.
- Crear pull requests para revisión humana.
- Crear comentarios en PRs e issues.
- Consultar status checks.

El documento contractual (AGENTS.md, secciones 12 y reglas innegociables) establece restricciones estrictas:

- **Permitido:** leer repositorios autorizados, crear ramas de trabajo, commits en ramas de trabajo, leer/crear issues y PRs, comentar, consultar checks.
- **Prohibido:** administrar repositorios/miembros/secretos, modificar reglas de protección, hacer merge, push directo a ramas protegidas.
- **Obligatorio:** branch protection, PR requerido, revisiones humanas, status checks, CODEOWNERS, identidad del agente sin capacidad de bypass.
- **Tokens:** temporales, de alcance limitado, emitidos solo cuando una tarea está autorizada.

## Problema

¿Qué método de autenticación y autorización con GitHub ofrece el mejor equilibrio entre mínimo privilegio, granularidad de permisos, trazabilidad y seguridad, permitiendo que el agente actúe en nombre de la plataforma (no de un usuario humano) con identidad claramente diferenciada?

## Alternativas consideradas

### Alternativa A: Personal Access Token (PAT) de un usuario administrador

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Máxima: generar un token en GitHub Settings, ponerlo en una variable de entorno, listo. |
| **Permisos** | Gruesos: un PAT tiene los permisos del usuario que lo creó. Si el usuario es admin del repositorio, el token tiene acceso total, incluyendo bypass de branch protection, merge directo, administración de secretos. |
| **Trazabilidad** | Pésima: todos los commits, PRs y acciones aparecen como realizados por el usuario dueño del PAT, no por la plataforma o el agente. Imposible distinguir acciones humanas de acciones automatizadas. |
| **Rotación** | Manual: si el token se compromete, requiere rotación manual. Si el usuario abandona la organización, el token deja de funcionar y toda la plataforma se cae. |
| **Mínimo privilegio** | Imposible: el PAT clásico tiene acceso a todos los repositorios que el usuario puede ver. Los fine-grained PATs (2022+) permiten limitar por repositorio, pero siguen atados a un usuario humano. |
| **Coherencia con AGENTS.md** | **Rechazada:** viola "mínimo privilegio", "identidad del agente sin capacidad de bypass", "tokens temporales de alcance limitado". |

**Conclusión:** Descartada. Usar un PAT personal para una plataforma automatizada es una mala práctica de seguridad reconocida. GitHub recomienda GitHub Apps para integraciones automatizadas.

### Alternativa B: OAuth App

| Criterio | Evaluación |
|---|---|
| **Autenticación** | OAuth 2.0 con autorización de usuario. Cada organización autoriza la app una vez. |
| **Permisos** | Definidos a nivel de OAuth App (scopes), pero son más gruesos que los de una GitHub App. Los scopes de OAuth no permiten granularidad por repositorio específico. |
| **Identidad** | Las acciones aparecen como realizadas por el usuario que autorizó la OAuth App, no como la app misma. Confunde la auditoría. |
| **Tokens** | OAuth tokens de usuario, no de instalación. Si el usuario que autorizó pierde acceso, el token se invalida. La plataforma depende de un usuario humano específico. |
| **Rate limiting** | Basado en el usuario que autorizó (+ la OAuth App). Menor que el de una GitHub App (basado en la instalación). |
| **Coherencia** | **Rechazada:** AGENTS.md especifica GitHub App, no OAuth App. |

**Conclusión:** Descartada. Las OAuth Apps están diseñadas para aplicaciones que actúan en nombre de un usuario, no como una entidad autónoma (plataforma CI/bot).

### Alternativa C: Deploy keys por repositorio

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Moderada: agregar una deploy key por repositorio autorizado. |
| **Permisos** | Read-only o read-write, pero a nivel de repositorio completo. No permiten granularidad (issues sí/no, PRs sí/no, administración sí/no). |
| **Capacidades** | Muy limitadas: deploy keys solo permiten acceso Git (clone, push). No permiten crear issues, PRs, comentarios, ni consultar status checks. |
| **Trazabilidad** | Pésima: los commits aparecen como de un "deploy key" anónimo. La plataforma no tiene identidad en GitHub. |
| **Coherencia** | **Rechazada:** no cumple con los permisos requeridos (issues, PRs, comentarios, checks). |

**Conclusión:** Descartada. Las deploy keys no tienen las capacidades de API REST/GraphQL necesarias para el flujo de trabajo completo.

### Alternativa D: GitHub App (seleccionada)

| Criterio | Evaluación |
|---|---|
| **Instalación** | Cada organización/cliente instala la GitHub App en repositorios específicos (no en todos). El cliente controla qué repositorios expone. |
| **Permisos** | Granulares a nivel de API: `contents: read/write`, `pull_requests: read/write`, `issues: read/write`, `metadata: read`, `checks: read`. Cada permiso se solicita explícitamente y el instalador los aprueba. |
| **Identidad** | La GitHub App tiene su propia identidad (@inverai-bot). Commits, PRs, issues y comentarios aparecen como realizados por la app, claramente diferenciados de acciones humanas. |
| **Tokens** | Efímeros y de alcance limitado: tokens de instalación válidos por 1 hora, generados por cada tarea autorizada. No hay un token persistente que pueda ser robado. |
| **Rate limiting** | 5,000 requests/hora por instalación (no por usuario). Escala adecuadamente para múltiples repositorios. |
| **Rotación** | La clave privada de la GitHub App se rota periódicamente. Los tokens de instalación rotan automáticamente cada hora. |
| **Webhooks** | La GitHub App puede suscribirse a eventos (push, PR, check_run) para reaccionar a cambios. |
| **Coherencia con AGENTS.md** | **Total:** especifica GitHub App, permisos mínimos, tokens temporales, identidad de agente sin bypass. |

**Conclusión:** Seleccionada.

## Decisión

Se implementa la integración con GitHub mediante una **GitHub App** detrás del adaptador `GitHubPort`:

### Puerto: `GitHubPort`

```typescript
interface GitHubPort {
  // Contenido
  getContent(params: GetContentParams): Promise<FileContent>;
  getRepository(params: GetRepositoryParams): Promise<Repository>;

  // Ramas
  createBranch(params: CreateBranchParams): Promise<Branch>;
  getBranch(params: GetBranchParams): Promise<Branch>;

  // Commits
  createCommit(params: CreateCommitParams): Promise<Commit>;

  // Pull Requests
  createPullRequest(params: CreatePullRequestParams): Promise<PullRequest>;
  getPullRequest(params: GetPullRequestParams): Promise<PullRequest>;
  createComment(params: CreateCommentParams): Promise<Comment>;

  // Issues
  createIssue(params: CreateIssueParams): Promise<Issue>;
  getIssue(params: GetIssueParams): Promise<Issue>;
  createIssueComment(params: CreateIssueCommentParams): Promise<Comment>;

  // Checks
  getChecks(params: GetChecksParams): Promise<Check[]>;
}
```

### Adaptador: `GitHubAppAdapter`

Implementa `GitHubPort` usando Octokit (`@octokit/rest` y `@octokit/auth-app`):

```typescript
class GitHubAppAdapter implements GitHubPort {
  private async getInstallationToken(installationId: number): Promise<string> {
    // Crea token de instalación válido por 1 hora
    // Usando la clave privada de la GitHub App (desde SecretManagerPort)
  }

  async createCommit(params: CreateCommitParams): Promise<Commit> {
    const token = await this.getInstallationToken(params.installationId);

    // Verificar que la rama de destino NO es una rama protegida
    await this.assertNotProtectedBranch(params.branch);

    // Crear commit usando Octokit
    const octokit = new Octokit({ auth: token });
    // ...
  }
}
```

### Permisos de la GitHub App solicitados

| Permiso | Nivel | Justificación |
|---|---|---|
| `contents` | **Read** | Leer archivos del repositorio |
| `contents` | **Write** | Crear commits en ramas de trabajo (NUNCA en main/master) |
| `metadata` | **Read** | Leer metadatos del repositorio (obligatorio con cualquier otro permiso) |
| `pull_requests` | **Read & Write** | Crear PRs, leer PRs existentes, comentar en PRs |
| `issues` | **Read & Write** | Leer y crear issues, comentar en issues |
| `checks` | **Read** | Consultar resultados de status checks |

### Permisos NO solicitados (prohibidos)

| Permiso | Razón de exclusión |
|---|---|
| `administration` | No administrar repositorios, ramas protegidas, webhooks |
| `members` | No administrar miembros de la organización |
| `secrets` | No leer ni modificar secretos de GitHub Actions o Codespaces |
| `actions` | No modificar workflows de GitHub Actions |
| `environments` | No modificar entornos de deployment |
| `packages` | No publicar paquetes |
| `pages` | No administrar GitHub Pages |
| `security_events` | No modificar alertas de seguridad |

### Flujo de autorización por tarea

```
1. Usuario solicita ejecutar tarea T en repositorio R, organización O
2. Backend verifica: usuario tiene permiso para R en O
3. Backend verifica: R tiene la GitHub App instalada
4. Backend crea TaskExecution autorizada
5. ExecutionOrchestrator prepara sandbox
6. ANTES de invocar al agente:
   a. Backend solicita token de instalación a GitHub (válido 1 hora)
   b. Token se inyecta en el sandbox como variable de entorno
   c. Token se almacena solo en memoria del sandbox, nunca en logs
7. Agente ejecuta en sandbox usando el token
8. Al finalizar (éxito o error):
   a. El token expira naturalmente (1 hora) o se revoca manualmente
   b. El sandbox se destruye (token eliminado con él)
```

### Controles obligatorios en repositorios autorizados

Antes de que la plataforma pueda trabajar con un repositorio, el administrador del repositorio DEBE configurar:

1. **Branch protection en `main`/`master`:**
   - Require pull request before merging.
   - Require approvals (mínimo 1).
   - Require status checks to pass.
   - Require conversation resolution.
   - Include administrators (el agente no puede bypassar).

2. **CODEOWNERS:**
   - Archivo `.github/CODEOWNERS` que asigna revisores obligatorios.
   - El agente (@inverai-bot) NO es CODEOWNER de ningún path.

3. **Ruleset / Push protection:**
   - Bloquear push directo a ramas protegidas para todos los actores, incluido @inverai-bot.

La plataforma verificará estas configuraciones al registrar un repositorio y rechazará trabajar con repositorios que no cumplan.

## Consecuencias

### Positivas

- **Mínimo privilegio real:** la GitHub App solo tiene los 6 permisos listados arriba. No puede hacer merge, bypass branch protection, administrar secretos, ni acceder a repositorios donde no está instalada.
- **Instalación controlada por el cliente:** cada organización decide en qué repositorios instala la app. La plataforma no tiene acceso automático a toda la organización.
- **Identidad clara del agente:** todos los commits, PRs, issues y comentarios aparecen como realizados por @inverai-bot. Los revisores humanos saben exactamente qué fue generado por IA.
- **Tokens efímeros:** un token de instalación solo vive 1 hora y solo existe durante la ejecución de una tarea. No hay credenciales persistentes que puedan ser robadas del backend.
- **Rotación de clave privada:** la GitHub App tiene una clave privada que se rota periódicamente sin afectar las instalaciones existentes.
- **Rate limiting por instalación:** 5,000 req/h por instalación. Con múltiples repositorios instalados, la capacidad escala linealmente.
- **Webhooks para eventos:** la app puede suscribirse a eventos de PR (aprobado, cambios solicitados, merged) y reaccionar automáticamente.
- **Adaptador intercambiable:** `GitHubPort` abstrae GitHub. Si en el futuro se integra GitLab o Bitbucket, se implementa un nuevo adaptador.

### Negativas

- **Fricción de instalación inicial:** cada organización debe instalar manualmente la GitHub App en los repositorios deseados. No es self-service automático (por diseño de seguridad).
- **Mantenimiento de la app:** la GitHub App debe mantenerse actualizada en GitHub (puede requerir cambios en la configuración de permisos si se añaden nuevas capacidades).
- **Clave privada como secreto crítico:** la clave privada de la GitHub App es un secreto de alto impacto. Si se compromete, un atacante puede emitir tokens de instalación para todas las organizaciones que instalaron la app. Requiere protección de máximo nivel (Vault, HSM, nunca en .env de desarrollo).
- **Webhooks requieren endpoint público:** para recibir eventos de GitHub, la plataforma necesita un endpoint accesible desde internet. En staging, esto requiere un webhook proxy (smee.io) o tunnel.
- **Octokit como dependencia:** aunque está detrás de `GitHubPort`, Octokit es una biblioteca grande. Si GitHub deprecia la API REST en favor de GraphQL, puede requerir migración.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| La clave privada de la GitHub App se compromete | Baja | Catastrófico | Almacenar en Vault/gestor de secretos, nunca en .env. Rotación automática cada 90 días. Monitoreo de uso anómalo de tokens. |
| El agente intenta hacer push a `main` a pesar de la verificación | Baja | Alto | Doble verificación: (1) el adaptador `createCommit` valida que la rama no es protegida antes de llamar a GitHub, (2) branch protection en GitHub rechaza el push aunque el adaptador falle. Defensa en profundidad. |
| Un repositorio no tiene branch protection configurado | Media | Alto | La plataforma verifica branch protection al registrar el repositorio y rechaza trabajar si no está configurado. Monitoreo continuo: si se desconfigura, se pausan las tareas para ese repositorio. |
| La GitHub App es suspendida por GitHub (violación de ToS) | Muy baja | Alto | Cumplir estrictamente los términos de servicio de GitHub. No automatizar acciones que GitHub prohíbe. Tener un plan de contingencia con GitLab/Bitbucket como alternativa. |
| Rate limit de 5,000 req/h es insuficiente para múltiples agentes | Baja | Medio | Implementar caché de respuestas de lectura (metadatos, contenido de archivos). Usar GraphQL API (más eficiente que REST) para reducir número de requests. |

## Seguridad

### Ciclo de vida del token de instalación

```
┌─────────────┐
│ Tarea        │
│ Autorizada   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────┐
│ SecretManagerPort       │
│ Obtiene GitHub App      │
│ private key + app ID    │
└──────────┬──────────────┘
           │
           ▼
┌─────────────────────────┐
│ GitHubAppAdapter        │
│ POST /app/installations │
│ /{id}/access_tokens    │  ← JWT firmado con private key
└──────────┬──────────────┘
           │
           ▼
┌─────────────────────────┐
│ Token de instalación     │
│ - Válido 1 hora          │
│ - Scope: repositorio R   │
│ - Permisos: limitados    │
└──────────┬──────────────┘
           │ Inyectado en sandbox
           ▼
┌─────────────────────────┐
│ Sandbox (Docker)        │
│ - Variable GITHUB_TOKEN │
│ - Solo memoria, no disco│
└──────────┬──────────────┘
           │ Tarea completada
           ▼
┌─────────────────────────┐
│ Destrucción del sandbox │
│ - Token eliminado       │
│ - Revocación opcional   │
│   DELETE /installation/ │
│   /token                │
└─────────────────────────┘
```

### Verificación de branch protection

Antes de cada tarea, el adaptador consulta la API de GitHub:

```
GET /repos/{owner}/{repo}/branches/{branch}/protection
```

Si la respuesta es 404 (sin protección), la tarea se rechaza. Si la protección existe pero no requiere PR o no tiene required reviewers, se registra una advertencia pero se permite (el administrador del repo es responsable de configurar protección adecuada; la plataforma recomienda y verifica, pero no impone unilateralmente).

### Identidad del agente en commits

Commits generados por la plataforma usan:

```
Author: InverAI Bot <bot@inverai.dev>
Committer: InverAI Bot <bot@inverai.dev>
```

Esto es configurable en el adaptador y permite a los CODEOWNERS identificar instantáneamente commits de IA.

## Costo

| Concepto | Costo |
|---|---|
| GitHub App | $0 (crear una GitHub App es gratuito) |
| Octokit | Open source (MIT), $0 |
| Clave privada (rotación) | $0 (gestión interna) |
| Desarrollo del adaptador | ~2 semanas |

No hay costo de licenciamiento.

## Migración

No aplica. El proyecto nace con GitHub App.

### Migración futura de proveedor de Git (GitHub → GitLab/Bitbucket)

Si se decidiera soportar múltiples proveedores de Git:

1. Renombrar `GitHubPort` a `GitHostingPort` (o mantener `GitHubPort` y añadir `GitLabPort`, `BitbucketPort`).
2. Implementar `GitLabAdapter` o `BitbucketAdapter` cumpliendo el puerto.
3. Cada repositorio registrado indica su `git_provider` (GitHub, GitLab, Bitbucket).
4. El `ExecutionOrchestrator` selecciona el adaptador según el `git_provider` del repositorio.

Tiempo estimado: 3-4 semanas para GitLab, similar para Bitbucket.

## Rollback

No aplica para la decisión fundacional. Si se requiriera migrar de GitHub App a otro método de autenticación (escenario improbable):

1. Implementar nuevo adaptador (GitHubAppAdapter → PersonalAccessTokenAdapter, por ejemplo).
2. Cambiar la configuración de inyección de dependencias en NestJS.
3. Toda la lógica de negocio permanece intacta (depende de `GitHubPort`).

Tiempo estimado: 1-2 semanas.
