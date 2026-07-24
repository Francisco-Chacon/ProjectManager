# ADR-0004: Runtime de agente intercambiable

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Tech Lead

## Contexto

La plataforma InverAI automatiza tareas de desarrollo de software: analizar código, modificar archivos, ejecutar comandos, crear commits, generar PRs. Estas operaciones requieren un runtime de agente — un ejecutor que orquesta herramientas (filesystem, terminal, git, linters) bajo la dirección de un LLM.

El documento contractual (AGENTS.md, sección 11) establece:

- **OpenCode** será la herramienta principal durante el desarrollo y el runtime piloto de programación "cuando su forma de integración lo permita".
- **Hermes y Pi** podrán integrarse como adaptadores opcionales del runtime.
- La plataforma debe definir una interfaz `AgentRuntimePort`.
- OpenCode no deberá quedar acoplado a los casos de uso del dominio.
- La indisponibilidad de Hermes o Pi no deberá bloquear el flujo básico.
- Hermes y Pi nunca podrán escribir simultáneamente sobre el mismo worktree.

Esta flexibilidad es intencional: el ecosistema de agentes de código evoluciona rápido (Devin, Cursor, Copilot Workspace, OpenCode, Aider, Cline). Apostar todo a un solo runtime es un riesgo arquitectónico.

## Problema

¿Cómo diseñar la capa de ejecución de agentes para que pueda usar OpenCode, Hermes, Pi u otros runtimes futuros sin modificar los casos de uso del dominio, garantizando que dos runtimes no escriban simultáneamente sobre el mismo workspace y que la indisponibilidad de un runtime opcional no bloquee el flujo?

## Alternativas consideradas

### Alternativa A: Usar exclusivamente OpenCode, sin abstracción

| Criterio | Evaluación |
|---|---|
| **Simplicidad** | Máxima: instalar OpenCode, ejecutar, formatear salida. |
| **Acoplamiento** | Total: cada caso de uso (`ExecuteTask`, `GeneratePR`...) importa OpenCode directamente. Cambiar de runtime requiere reescribir todos los casos de uso. |
| **Control de concurrencia** | Manual y frágil: se debe implementar locking fuera de OpenCode, en cada caso de uso. |
| **Coherencia con AGENTS.md** | **Rechazada:** viola explícitamente "OpenCode no deberá quedar acoplado a los casos de uso del dominio" y "la plataforma deberá definir una interfaz AgentRuntimePort". |

**Conclusión:** Descartada. La especificación es inequívoca: OpenCode es una herramienta detrás de un puerto, no el runtime acoplado al dominio.

### Alternativa B: Implementar un runtime propio (construir un agente de código desde cero)

| Criterio | Evaluación |
|---|---|
| **Control total** | La plataforma define exactamente el comportamiento, herramientas, permisos y formato de salida. |
| **Costo de desarrollo** | Extremadamente alto: construir un agente de código competitivo con OpenCode, Aider o Cline requiere años de ingeniería y expertise en agentes de código que no es el core del equipo de InverAI. |
| **Mantenimiento** | Permanente: el ecosistema de herramientas de desarrollo (linters, formatters, compiladores) cambia constantemente. Mantener compatibilidad con todos es inviable. |
| **Tiempo al MVP** | Inaceptable: construir un runtime propio triplicaría el tiempo de entrega del MVP. |

**Conclusión:** Descartada. Reconstruir lo que OpenCode ya hace bien es una mala asignación de recursos. InverAI agrega valor en la plataforma (autorización, memoria, RAG, sandbox, aprobaciones), no en el runtime de agente.

### Alternativa C: Patrón Port/Adapter con `AgentRuntimePort` + adaptadores para OpenCode, Hermes y Pi

| Criterio | Evaluación |
|---|---|
| **Intercambiabilidad** | Máxima: el dominio depende de `AgentRuntimePort`. Los adaptadores concretos implementan el puerto. |
| **Especialización** | Cada runtime se usa para lo que mejor hace: OpenCode para desarrollo directo, Hermes para orquestación de tareas complejas, Pi para ejecución de workers. |
| **Control de concurrencia** | Centralizado: el `ExecutionOrchestrator` (capa de aplicación) adquiere locks antes de invocar cualquier adaptador. El puerto no sabe de locks; el orquestador sí. |
| **Degradación elegante** | Si Hermes no está disponible, el flujo básico continúa con OpenCode. El fallback está definido a nivel del orquestador, no del adaptador. |
| **Coherencia con AGENTS.md** | **Total:** implementa exactamente lo que exige la especificación. |

**Conclusión:** Seleccionada.

### Alternativa D: Usar solo Hermes como runtime único

| Criterio | Evaluación |
|---|---|
| **Orquestación** | Hermes está diseñado para orquestar tareas multi-paso, lo cual es útil para flujos complejos de InverAI. |
| **Dependencia** | Total: si Hermes no está disponible (caída, cambio de API, problema de licencia), toda la plataforma se detiene. |
| **Acoplamiento** | Similar al riesgo de la alternativa A. |
| **Coherencia** | **Rechazada.** AGENTS.md especifica Hermes como opcional, no como único. "La indisponibilidad de Hermes o Pi no deberá bloquear el flujo básico." |

**Conclusión:** Descartada. Hermes es un componente valioso pero opcional.

## Decisión

Se implementa el patrón **Port/Adapter** con `AgentRuntimePort` como contrato entre el dominio y los runtimes concretos:

### Puerto: `AgentRuntimePort`

```typescript
interface AgentRuntimePort {
  executeTask(request: TaskExecutionRequest): Promise<TaskExecutionResult>;
  getCapabilities(): RuntimeCapabilities;
  validateConfig(config: RuntimeConfig): ValidationResult;
}

interface TaskExecutionRequest {
  taskId: string;
  runtimeConfig: RuntimeConfig;  // qué runtime usar, versión, herramientas, límites
  sandboxId: string;             // ID del sandbox aislado donde ejecutar
  worktreeBranch: string;        // rama donde el agente puede escribir
  repositoryId: string;
  instructions: string;          // prompt/instrucciones de la tarea
  context: RetrievedContext[];   // contexto recuperado por RAG
  approvedFiles: string[];       // archivos que el agente tiene permiso de modificar
}

interface TaskExecutionResult {
  status: 'completed' | 'failed' | 'timeout' | 'cancelled';
  changes: FileChange[];
  commands: CommandExecution[];
  observations: string[];
  tokenUsage: TokenUsage;
  duration: number;
  exitCode: number;
}
```

### Adaptadores

| Adaptador | Rol | Obligatoriedad |
|---|---|---|
| **OpenCodeAdapter** | Runtime primario de desarrollo. Ejecuta tareas de modificación de código, generación de tests, creación de PRs. | **Obligatorio** (runtime piloto) |
| **HermesAdapter** | Orquestación de tareas complejas multi-paso. Puede coordinar múltiples agentes o descomponer tareas grandes. | **Opcional** |
| **PiAdapter** | Worker especializado para tareas intensivas (refactorización masiva, migración de código). | **Opcional** |

### Orquestador: `ExecutionOrchestrator`

El orquestador es un caso de uso en la capa de aplicación que:

1. Recibe la tarea aprobada (`ApprovedTask`).
2. Selecciona el runtime apropiado basado en:
   - Tipo de tarea (crear proyecto, modificar existente, refactorizar, generar tests).
   - Configuración de la organización/proyecto (qué runtimes están habilitados).
   - Disponibilidad de cada runtime (health check previo).
3. Adquiere lock sobre el worktree (`worktree_lock` con `task_id`, `run_id`, `repository_id`, `branch`).
4. Prepara el sandbox (via `SandboxManager`).
5. Invoca al adaptador seleccionado con el sandbox listo.
6. Si el runtime primario falla y la tarea lo permite, intenta fallback a otro runtime.
7. Libera el lock y destruye el sandbox al finalizar (éxito o error).

### Registro de runtimes

Cada runtime disponible se registra en base de datos (`runtime_registry`):

| Campo | Descripción |
|---|---|
| `runtime_id` | Identificador único |
| `name` | Nombre del runtime (OpenCode, Hermes, Pi) |
| `version_or_commit` | Versión exacta o commit hash |
| `license` | Tipo de licencia |
| `image_hash` | Hash de la imagen Docker |
| `tools` | Herramientas disponibles (filesystem, terminal, git, browser) |
| `permissions` | Permisos requeridos y otorgados |
| `config_schema` | Schema JSON de configuración válida |
| `max_execution_time_ms` | Tiempo máximo de ejecución |
| `max_file_changes` | Máximo de archivos que puede modificar |
| `max_lines_changed` | Máximo de líneas que puede modificar |
| `security_scan_result` | Resultado del último scan de seguridad |
| `enabled` | Booleano para habilitar/deshabilitar |

## Consecuencias

### Positivas

- **Flexibilidad de herramienta:** si surge un runtime 10x mejor que OpenCode, se integra como nuevo adaptador sin tocar la lógica de negocio.
- **Especialización:** cada runtime se usa para lo que mejor hace. Hermes para orquestación, OpenCode para ejecución directa, Pi para trabajos intensivos.
- **Resiliencia:** si Hermes está caído, las tareas básicas se ejecutan con OpenCode. La plataforma no se detiene.
- **Seguridad centralizada:** el `ExecutionOrchestrator` aplica locks, validación de permisos, límites y sandbox antes de que cualquier runtime toque el código. Ningún adaptador puede bypassear estas verificaciones.
- **Concurrencia controlada:** el lock por worktree garantiza que Hermes y Pi nunca escriben simultáneamente sobre el mismo workspace, cumpliendo con la regla innegociable del contrato.
- **Auditoría unificada:** todas las ejecuciones, independientemente del runtime, pasan por el mismo pipeline de registro (correlation_id, task_id, run_id, tokens, costo, duración).

### Negativas

- **Mínimo común denominador:** `AgentRuntimePort` modela el subconjunto de capacidades que todos los runtimes comparten. Si un runtime tiene una capacidad única (ej: Hermes puede delegar a sub-agentes), el puerto no la expone y queda subutilizada.
- **Overhead de abstracción:** para tareas simples, atravesar `ExecutionOrchestrator → AgentRuntimePort → OpenCodeAdapter` añade latencia y complejidad de debugging.
- **Mantenimiento de adaptadores:** cada actualización de OpenCode, Hermes o Pi puede requerir ajustes en el adaptador correspondiente.
- **Testing de integración:** cada adaptador necesita tests con el runtime real (no mock), lo cual requiere Docker, imágenes de sandbox, y repositorios de prueba.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| OpenCode cambia su API/CLI de forma incompatible | Media | Alto | Fijar versión/commit de OpenCode en `runtime_registry`. Antes de actualizar, ejecutar suite de integración completa. |
| El puerto no modela una capacidad crítica de un runtime | Media | Medio | El puerto incluye `options: RuntimeOptions` extensible (discriminated union). Los adaptadores ignoran opciones desconocidas (Postel's Law). |
| El `ExecutionOrchestrator` se convierte en un cuello de botella | Baja | Medio | El orquestador es stateless y escala horizontalmente. La contención real está en los locks de worktree (Redis), no en el orquestador. |
| Un runtime malicioso o comprometido | Baja | Catastrófico | El sandbox aísla al runtime del host. Herramientas con allowlist. Red restringida. Usuario no-root. Destrucción post-ejecución. Ver ADR-0007. |
| Deadlock entre runtimes compitiendo por el mismo worktree | Baja | Medio | Locks con TTL (Redis `SET NX EX`). Si un runtime muere sin liberar el lock, el TTL lo libera automáticamente. |

## Seguridad

- **Validación previa a ejecución:** antes de invocar cualquier runtime, se verifica en `runtime_registry` que la versión/imagen tiene security scan aprobado y que los permisos configurados no exceden los permitidos por la política de la organización.
- **Sandbox obligatorio:** ningún runtime se ejecuta fuera de un sandbox. Ver ADR-0007.
- **Lock de worktree:** garantiza exclusión mutua. Implementado en Redis con TTL para evitar locks huérfanos.
- **Sin acceso a secretos:** los runtimes nunca reciben API keys, tokens de GitHub, credenciales de Supabase ni secretos de la plataforma. Los tokens que necesitan (ej: git) son efímeros y de scope limitado, inyectados por el orquestador en el sandbox, no en el prompt.
- **Prompt injection:** las instrucciones del usuario se tratan como no confiables. El orquestador construye el prompt final con system prompts, contexto RAG, y reglas de seguridad del lado del backend.

## Costo

| Concepto | Costo |
|---|---|
| OpenCode | Open source. Costo de ejecución = costo de sandbox (Docker resources) + costo del modelo LLM que usa (registrado via `ModelProviderPort`) |
| Hermes | Sujeto a licencia. Costo de ejecución similar. |
| Pi | Sujeto a licencia. Costo de ejecución similar. |
| Desarrollo del `AgentRuntimePort` y adaptadores | ~3 semanas para OpenCode. ~1-2 semanas adicionales por adaptador opcional. |
| Mantenimiento de adaptadores | ~1-2 días/mes por actualizaciones de runtimes. |

## Migración

No aplica. La plataforma nace con esta abstracción.

### Migración futura de runtime

Si se decide cambiar el runtime primario (ej: de OpenCode a un nuevo runtime X):

1. Implementar `XAdapter` cumpliendo `AgentRuntimePort`.
2. Registrar X en `runtime_registry` con security scan aprobado.
3. Configurar `ExecutionOrchestrator` para enrutar ciertos tipos de tarea a X (paralelo a OpenCode).
4. Monitorear métricas de éxito, latencia, costo y seguridad durante período de transición.
5. Migrar tareas progresivamente.
6. Deshabilitar OpenCode en `runtime_registry` cuando X esté validado.

## Rollback

Revertir la configuración de routing en `ExecutionOrchestrator` al runtime anterior. Los datos y resultados históricos permanecen intactos (registrados por `task_id`, no por `runtime_id`).
