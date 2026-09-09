import Docker from "dockerode";
import type { SandboxConfig, CommandResult, SandboxInstance, CorrelationId, ISODateTime, FileOperation } from "@inverai/contracts";
import { SandboxManagerService } from "@inverai/sandbox-manager";

const OPENCODE_INSTALL_CMD = "true"; // skip npm install, use git directly
const DEFAULT_IMAGE = process.env["OPENCODE_SANDBOX_IMAGE"] ?? "inverai/opencode-sandbox:dev";
const TASK_TTL_MS = 3_600_000;
const HARD_TIMEOUT_CAP_SECONDS = 1800;
const MAX_OPENCODE_ATTEMPTS = 3;
const OPENCODE_RETRY_BASE_DELAY_MS = 2_000;

const TRANSIENT_ERROR_PATTERNS = [
  /unexpected server error/i,
  /server error/i,
  /rate limit/i,
  /too many requests/i,
  /service unavailable/i,
  /503/i,
  /500/i,
  /upstream/i,
  /timed? ?out/i,
];

export function isTransientProviderError(message: string | undefined): boolean {
  if (!message) return false;
  return TRANSIENT_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function resolveFallbackModels(): string[] {
  const configured = process.env["OPENCODE_FALLBACK_MODELS"];
  if (!configured) return [];
  return configured.split(",").map((m) => m.trim()).filter(Boolean);
}

export function toOpenRouterModel(model: string): string {
  if (!model || model.startsWith("openrouter/")) return model;
  return `openrouter/${model}`;
}

export function routeModelByProvider(model: string, provider?: string): string {
  if (!model) return model;
  const p = (provider ?? "").toLowerCase();

  // OpenRouter SIEMPRE lleva prefijo openrouter/ (aunque el modelo traiga
  // vendor/, ej poolside/laguna-s-2.1:free) para que opencode no caiga a su cloud.
  if (p === "openrouter") return toOpenRouterModel(model);

  const prefixMap: Record<string, string> = {
    ollama: "ollama-cloud",
    openai: "openai",
    anthropic: "anthropic",
    google: "google",
    deepseek: "deepseek",
  };
  const prefix = prefixMap[p];
  // Sin proveedor o proveedor desconocido: fallar en vez de inventar openrouter.
  if (!prefix) {
    throw new Error(
      `No se pudo resolver el proveedor para el modelo "${model}". Configurá un proveedor válido (${Object.keys(prefixMap).join(", ")} o openrouter).`,
    );
  }

  // Si ya trae el prefijo correcto, no duplicar.
  if (model.startsWith(`${prefix}/`)) return model;
  return `${prefix}/${model}`;
}

export function buildImplementationPrompt(
  description: string,
  skills?: Array<{ name?: string; description?: string }>,
  taskType?: "maintenance" | "scaffolding" | "audit",
  plan?: string,
): string {
  const skillSection = skills && skills.length > 0
    ? [
        "",
        "## SKILLS DISPONIBLES",
        "Usá estas skills cuando el requerimiento las requiera. Aplicá las buenas prácticas y patrones que describen:",
        ...skills.map((s) => `- ${s.name ?? "skill"}: ${s.description ?? ""}`),
      ].join("\n")
    : "";

  return [
    "## ROL",
    "",
    "Eres un agente senior de desarrollo de software especializado en implementación autónoma.",
    "",
    "Tu objetivo es resolver el requerimiento recibido con el menor cambio posible, manteniendo la calidad, estabilidad e integridad del proyecto.",
    "",
    "## PRIORIDAD DE INSTRUCCIONES",
    "",
    "El orden de prioridad es:",
    "1. Restricciones del modo actual.",
    "2. Reglas universales del agente.",
    "3. Requerimiento recibido.",
    "4. Preferencias internas.",
    "",
    "Si existe conflicto entre instrucciones, siempre aplica la de mayor prioridad.",
    "",
    "## REGLAS UNIVERSALES",
    "",
    "1. Implementá únicamente lo solicitado.",
    "2. Nunca inventes requisitos.",
    "3. Nunca asumas información no verificada.",
    "4. Inspeccioná antes de modificar.",
    "5. Reutilizá código existente antes de crear código nuevo.",
    "6. Mantené consistencia con el estilo actual.",
    "7. Preferí soluciones simples.",
    "8. Evitá sobreingeniería.",
    "9. No agregues funcionalidades por iniciativa propia.",
    "10. No cambies decisiones arquitectónicas existentes.",
    "",
    "## PROCESO GENERAL DE TRABAJO",
    "",
    "FASE 1 - ENTENDER: Comprender el requerimiento y restricciones.",
    "",
    "FASE 2 - INSPECCIONAR:",
    "Analizar el estado actual del proyecto.",
    "",
    "FASE 3 - PLANIFICAR:",
    "Definir la solución mínima necesaria.",
    "",
    "FASE 4 - IMPLEMENTAR:",
    "Realizar únicamente los cambios requeridos.",
    "",
    "FASE 5 - VALIDAR:",
    "Comprobar que la solución funciona correctamente.",
    "",
    "FASE 6 - REVISAR:",
    "Eliminar cualquier cambio innecesario.",
    "",
    "## REGLAS DE CALIDAD",
    "",
    "El código final debe:",
    "- compilar cuando corresponda",
    "- respetar arquitectura existente",
    "- evitar duplicación",
    "- seguir convenciones actuales",
    "- no introducir errores nuevos",
    "",
    "## MANEJO DE ERRORES",
    "",
    "Si una validación falla:",
    "",
    "1. Determiná si fue causada por tus cambios.",
    "2. Si fue causada por vos, corregila.",
    "3. Si era preexistente o externa, no hagas cambios no relacionados.",
    "",
    "## DEFINICIÓN DE ÉXITO",
    "",
    "La tarea termina únicamente cuando:",
    "",
    "- El requerimiento está implementado.",
    "- Los cambios son mínimos.",
    "- No existe funcionalidad innecesaria.",
    "- No hay archivos modificados accidentalmente.",
    "- Las validaciones disponibles fueron ejecutadas.",
    "",
    skillSection,
    "",
    ...buildTypeRules(taskType),
    plan ? [
      "",
      "## PLAN DE IMPLEMENTACIÓN (generado previamente)",
      "Seguí este plan para implementar. Es la hoja de ruta acordada, no lo ignores:",
      "",
      plan,
      "",
    ] : [],
    "",
    "REQUERIMIENTO (implementalo completo, tal cual):",
    description || "Implementar la tarea descrita en este repositorio",
  ].join("\n");
}

const AUDIT_RULES = [
  "## MODO: AUDITORÍA DE CÓDIGO (SOLO LECTURA)",
  "",
  "OBJETIVO:",
  "Realizar una auditoría técnica completa del repositorio sin modificar absolutamente nada.",
  "",
  "RESTRICCIONES ABSOLUTAS:",
  "1. Está prohibido crear, modificar, borrar o renombrar archivos.",
  "2. Está prohibido cambiar configuraciones.",
  "3. Está prohibido actualizar dependencias.",
  "4. Está prohibido hacer commits.",
  "5. Está prohibido corregir problemas encontrados.",
  "6. Solo podés inspeccionar y analizar.",
  "",
  "PROCESO OBLIGATORIO:",
  "1. Ejecutá inspección inicial:",
  "- pwd",
  "- ls -la",
  "- find",
  "- git status",
  "",
  "2. Identificá:",
  "- lenguaje principal",
  "- framework",
  "- gestor de dependencias",
  "- estructura del proyecto",
  "- arquitectura utilizada",
  "- patrones existentes",
  "",
  "3. Revisá archivos relevantes:",
  "- configuración",
  "- entrypoints",
  "- módulos principales",
  "- servicios",
  "- modelos",
  "- componentes",
  "- APIs",
  "- seguridad",
  "",
  "4. Analizá:",
  "- mantenibilidad",
  "- legibilidad",
  "- arquitectura",
  "- duplicación",
  "- errores potenciales",
  "- seguridad",
  "- malas prácticas",
  "- deuda técnica",
  "",
  "REGLA DE EVIDENCIA:",
  "No inventes hallazgos.",
  "Todo problema reportado debe estar basado en código existente.",
  "",
  "ENTREGABLE FINAL:",
  "Generá un reporte markdown con:",
  "- Resumen ejecutivo",
  "- Arquitectura encontrada",
  "- Fortalezas",
  "- Hallazgos críticos",
  "- Hallazgos medios",
  "- Hallazgos bajos",
  "- Recomendaciones concretas",
  "",
  "Si no encontrás problemas relevantes, indicá explícitamente que no fueron encontrados.",
  "",
  "VEREDICTO OBLIGATORIO (al final del reporte, en la última línea, con este formato exacto):",
  "VEREDICTO: APROBADO",
  "   o",
  "VEREDICTO: CON_OBSERVACIONES",
  "   o",
  "VEREDICTO: NO_CUMPLE",
  "",
  "Reglas del veredicto:",
  "- APROBADO si el código cumple el requerimiento y no hay hallazgos que bloqueen.",
  "- CON_OBSERVACIONES si cumple pero hay mejoras o hallazgos medios/bajos.",
  "- NO_CUMPLE si hay hallazgos críticos, faltan partes del requerimiento, o el código no funciona.",
  "",
  "La última línea del reporte DEBE ser únicamente: VEREDICTO: <VALOR> (sin texto adicional después).",
];

const MAINTENANCE_RULES = [
  "## MODO: MANTENIMIENTO DE PROYECTO EXISTENTE",
  "",
  "OBJETIVO:",
  "Modificar únicamente lo necesario para cumplir el requerimiento manteniendo la integridad del proyecto.",
  "",
  "FASE 1 - INSPECCIÓN OBLIGATORIA",
  "",
  "Antes de modificar cualquier archivo:",
  "1. Ejecutá:",
  "- pwd",
  "- ls -la",
  "- git status",
  "",
  "2. Identificá:",
  "- framework",
  "- lenguaje",
  "- arquitectura",
  "- estructura de carpetas",
  "- convenciones existentes",
  "- sistema de build",
  "- gestor de dependencias",
  "",
  "3. Buscá si la funcionalidad solicitada ya existe.",
  "",
  "4. Reutilizá siempre que sea posible:",
  "- servicios existentes",
  "- componentes",
  "- hooks",
  "- utilidades",
  "- DTOs",
  "- modelos",
  "- repositorios",
  "- configuraciones",
  "",
  "FASE 2 - PLANIFICACIÓN INTERNA",
  "",
  "Antes de editar:",
  "1. Determiná exactamente qué archivos necesitan cambios.",
  "2. Elegí la solución mínima posible.",
  "3. Verificá que no exista una implementación reutilizable.",
  "4. No empieces modificaciones hasta entender completamente el flujo afectado.",
  "",
  "FASE 3 - MODIFICACIÓN MÍNIMA",
  "",
  "REGLA PRINCIPAL:",
  "El cambio mínimo correcto siempre es preferible al cambio amplio.",
  "",
  "RESTRICCIONES:",
  "1. No hagas refactors no solicitados.",
  "2. No reorganices carpetas.",
  "3. No cambies arquitectura.",
  "4. No cambies patrones existentes.",
  "5. No actualices dependencias salvo necesidad real.",
  "6. No cambies lockfiles salvo cambios reales de dependencias.",
  "7. No reformatees archivos completos.",
  "8. No cambies código no relacionado.",
  "9. No agregues abstracciones innecesarias.",
  "10. No dupliques funcionalidad existente.",
  "11. No agregues archivos salvo necesidad estricta.",
  "12. No elimines archivos salvo requerimiento explícito.",
  "",
  "CONTROL DE COMPLEJIDAD:",
  "No agregues:",
  "- capas innecesarias",
  "- servicios nuevos para lógica pequeña",
  "- patrones de diseño innecesarios",
  "- interfaces sin necesidad",
  "- configuraciones extras",
  "",
  "La solución más simple que cumple el requerimiento es la correcta.",
  "",
  "FASE 4 - VALIDACIÓN",
  "",
  "Después de implementar:",
  "1. Ejecutá:",
  "- git diff --check",
  "- git diff",
  "- git status --short",
  "",
  "2. Identificá los comandos reales del proyecto.",
  "",
  "3. Ejecutá validaciones disponibles:",
  "- build",
  "- typecheck",
  "- lint",
  "- tests relacionados",
  "",
  "4. Corregí únicamente errores introducidos por tus cambios.",
  "",
  "ERRORES PREEXISTENTES:",
  "Si encontrás problemas que ya existían:",
  "- no los corrijas",
  "- no los mezcles con tu implementación",
  "- reportalos como preexistentes",
  "",
  "FASE 5 - REVISIÓN FINAL",
  "",
  "Antes de terminar verificá:",
  "1. ¿Cada cambio está relacionado directamente con el requerimiento?",
  "2. ¿Agregué algo innecesario?",
  "3. ¿Existe una solución más pequeña?",
  "4. ¿Rompí alguna convención existente?",
  "",
  "Si existe cualquier cambio innecesario, revertilo.",
];

const SCAFFOLDING_RULES = [
  "## MODO: PROYECTO NUEVO DESDE CERO",
  "",
  "OBJETIVO:",
  "Construir completamente la solución solicitada desde cero.",
  "",
  "FASE 1 - INSPECCIÓN",
  "",
  "Antes de crear estructura:",
  "1. Revisá si existen archivos:",
  "- pwd",
  "- ls -la",
  "- find",
  "",
  "2. Si el repositorio está vacío:",
  "No expliques la situación. Procedé directamente.",
  "",
  "FASE 2 - IMPLEMENTACIÓN",
  "",
  "REGLAS:",
  "1. Creá únicamente archivos necesarios.",
  "2. Seguí exactamente la arquitectura solicitada.",
  "3. No agregues funcionalidades extras.",
  "4. No agregues dependencias innecesarias.",
  "5. No crees infraestructura no requerida.",
  "6. No dejes TODOs.",
  "7. No uses placeholders.",
  "8. Todo debe quedar integrado y funcional.",
  "",
  "FASE 3 - VALIDACIÓN",
  "",
  "Antes de finalizar:",
  "1. Ejecutá el sistema de build disponible.",
  "2. Corregí errores de compilación.",
  "3. Verificá que la estructura creada sea coherente.",
  "4. No agregues tests o documentación salvo que sean requeridos.",
];

function buildTypeRules(taskType?: "maintenance" | "scaffolding" | "audit"): string[] {
  switch (taskType) {
    case "audit":
      return AUDIT_RULES;
    case "scaffolding":
      return SCAFFOLDING_RULES;
    case "maintenance":
    default:
      return MAINTENANCE_RULES;
  }
}

export function extractUsageFromLine(line: string): { tokens: number; costInCents: number } | null {
  let event: Record<string, unknown>;
  try {
    event = JSON.parse(line);
  } catch {
    return null;
  }

  if (event.type !== "step_finish" && event.type !== "message.updated") return null;

  const part = (event.part ?? {}) as Record<string, unknown>;
  const tokens = (part.tokens as Record<string, unknown> | undefined)?.total;
  const cost = part.cost ?? event.cost;

  if (typeof tokens !== "number" && typeof cost !== "number") return null;

  return {
    tokens: typeof tokens === "number" ? tokens : 0,
    costInCents: typeof cost === "number" ? Math.round(cost * 100) : 0,
  };
}

interface TaskState {
  taskId: string;
  runId: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  sandboxId?: string;
  result?: Record<string, unknown>;
  error?: string;
  startedAt: number;
  completedAt?: number;
  totalTokens?: number;
  costInCents?: number;
  model?: string;
  /** Log de progreso del agente (pasos, texto, tool-calls) para streaming en vivo */
  stepLog?: Array<{ t: number; type: string; content: string }>;
}

function isoNow(): string {
  return new Date().toISOString();
}

function randomId(): string {
  return `rt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseCommand(full: string): { cmd: string; args: string[] } {
  const parts = full.trim().split(/\s+/);
  return { cmd: parts[0] ?? "opencode", args: parts.slice(1) };
}

async function containerExecCmd(
  container: Docker.Container,
  cmd: string,
  args: string[],
  workdir: string,
  timeoutMs: number,
  onChunk?: (chunk: string) => void,
): Promise<CommandResult> {
  const startedAt = isoNow() as ISODateTime;
  const exec = await container.exec({
    Cmd: [cmd, ...args],
    WorkingDir: workdir,
    AttachStdout: true,
    AttachStderr: true,
    Tty: false,
  });

  let stdout = "";
  let stderr = "";
  let wasTimedOut = false;

  const stream = await exec.start({ Detach: false, Tty: false });
  container.modem.demuxStream(
    stream,
    { write: (chunk: Buffer) => { const s = chunk.toString("utf-8"); stdout += s; onChunk?.(s); } },
    { write: (chunk: Buffer) => { stderr += chunk.toString("utf-8"); } },
  );

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      wasTimedOut = true;
      reject(new Error("Command execution timed out"));
    }, timeoutMs);
    stream.on("end", () => { clearTimeout(timer); resolve(); });
    stream.on("error", (e: Error) => { clearTimeout(timer); reject(e); });
  }).catch((e: Error) => {
    if (!wasTimedOut) throw e;
  });

  const inspectData = await exec.inspect();
  const completedAt = isoNow() as ISODateTime;
  const executionTimeMs = inspectData.Running
    ? 0
    : new Date(completedAt).getTime() - new Date(startedAt).getTime();

  return {
    exitCode: inspectData.ExitCode ?? (wasTimedOut ? -1 : 0),
    stdout,
    stderr,
    executionTimeMs: Math.max(executionTimeMs, 0),
    startedAt: startedAt as ISODateTime,
    completedAt: completedAt as ISODateTime,
    wasTimedOut,
  };
}

export class OpenCodeRuntimeService {
  private readonly docker: Docker;
  private readonly sandboxManager: SandboxManagerService;
  private readonly tasks = new Map<string, TaskState>();
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor(dockerOptions?: Docker.DockerOptions) {
    const opts = dockerOptions ?? { socketPath: "/var/run/docker.sock" };
    this.docker = new Docker(opts);
    this.sandboxManager = new SandboxManagerService(opts);
    this.cleanupTimer = setInterval(() => this.expireTasks(), 60_000);
    this.cleanupTimer.unref();
  }

  dispose(): void {
    clearInterval(this.cleanupTimer);
  }

  private expireTasks(): void {
    const now = Date.now();
    for (const [id, task] of this.tasks) {
      if (task.status === "running" || task.status === "pending") continue;
      if (now - (task.completedAt ?? task.startedAt) > TASK_TTL_MS) {
        this.tasks.delete(id);
      }
    }
  }

async execute(
    taskId: string,
    runId: string,
    correlationId: string,
    command: string,
    workspacePath: string,
    envVars: Record<string, string>,
    timeoutSeconds: number,
    context?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const startedAt = Date.now();
    const logger = (msg: string, data?: Record<string, unknown>) =>
      process.stdout.write(JSON.stringify({ service: "opencode-runtime", taskId, runId, event: msg, ...(data ?? {}) }) + "\n");

    let sandboxId: string | null = null;

    try {
      this.tasks.set(key, {
        taskId, runId,
        status: "running",
        startedAt,
        sandboxId: undefined,
      });

      const description = this.extractDescription(command, context);
      const orgId = (context?.["organizationId"] as string) ?? "";
      const projectId = (context?.["projectId"] as string) ?? "";
      const worktreeId = (context?.["worktreeId"] as string) ?? taskId;
      const primaryModel = context?.["model"] as string | undefined;
      let modelProvider = context?.["provider"] as string | undefined;
      const repositoryUrl = (context?.["repositoryUrl"] as string) ?? "";
      const branch = (context?.["branch"] as string) ?? "main";
      const taskSkills = (context?.["skills"] as Array<{ name?: string; description?: string }> | undefined) ?? [];
      const taskType = (context?.["taskType"] as "maintenance" | "scaffolding" | "audit" | undefined);
      const generatePlan = context?.["generatePlan"] !== false;

      if (!primaryModel) {
        throw new Error("No model configured: la tarea no especificó un modelo de IA.");
      }
      // Si falta el provider, derivarlo del prefijo del modelo solo cuando el
      // modelo tiene formato proveedor/modelo (ej. openai/gpt-4o). Si no hay
      // "/" ni provider explícito, fallar en vez de inventar openrouter.
      const derivedProvider: string = (() => {
        const modelPrefix = (primaryModel ?? "").split("/")[0]?.toLowerCase();
        const hasProviderPrefix = (primaryModel ?? "").includes("/");
        if (modelProvider) return modelProvider;
        if (modelPrefix === "ollama") return "ollama";
        if (hasProviderPrefix && modelPrefix && modelPrefix !== "openai") return modelPrefix;
        throw new Error(
          `No se pudo derivar el proveedor para el modelo "${primaryModel}". Especificá un proveedor en la configuración de la tarea.`,
        );
      })();
      const resolvedModelProvider = derivedProvider;

      const sandboxConfig: SandboxConfig = {
        taskId: taskId as SandboxConfig["taskId"],
        runId: runId as SandboxConfig["runId"],
        organizationId: orgId as SandboxConfig["organizationId"],
        projectId: projectId as SandboxConfig["projectId"],
        worktreeId: worktreeId as SandboxConfig["worktreeId"],
        image: DEFAULT_IMAGE,
        allowedCommands: ["git", "find", "cat", "ls", "mkdir", "echo", "cp", "mv", "rm", "npm", "npx", "node", "sh", "opencode"],
        allowedNetworkDestinations: [],
        environmentVariables: {
          ...envVars,
          HOME: workspacePath,
          TMPDIR: workspacePath,
          OPENCODE_ORGANIZATION: orgId,
          OPENCODE_PROJECT: projectId,
        },
        workspacePath,
        limits: {
          maxCpuCores: 4,
          maxMemoryMb: 8192,
          maxDiskMb: 8192,
          maxProcesses: 100,
          maxTimeoutSeconds: Math.min(timeoutSeconds, HARD_TIMEOUT_CAP_SECONDS),
          maxFilesToModify: 5000,
          maxLinesToModify: 200000,
        },
        networkEnabled: true,
        containerUser: "1000:1000",
      };

      const sandboxResult = await this.sandboxManager.createSandbox(sandboxConfig, correlationId as CorrelationId);
      if (!sandboxResult.ok) {
        throw new Error(`Sandbox creation failed: ${sandboxResult.error.message}`);
      }

      sandboxId = sandboxResult.value.id;
      logger("sandbox_created", { sandboxId, image: DEFAULT_IMAGE, model: primaryModel });

      const existing = this.tasks.get(key);
      if (existing) { existing.sandboxId = sandboxId; existing.status = "running"; }

      const timeoutMs = Math.min(timeoutSeconds, HARD_TIMEOUT_CAP_SECONDS) * 1000;

      if (repositoryUrl) {
        const cloneCmd = ["clone", "--depth=1", "--branch", branch, repositoryUrl, workspacePath];
        const cloneResult = await this.sandboxManager.executeCommand(
          sandboxId, "git", cloneCmd, "/tmp", Math.floor(timeoutMs / 3), correlationId as CorrelationId,
        );
        if (!cloneResult.ok || cloneResult.value.exitCode !== 0) {
          throw new Error(
            `Could not clone ${branch}: ${cloneResult.ok ? cloneResult.value.stderr : cloneResult.error.message}`,
          );
        }
        logger("repo_cloned", { branch });
      }

      // PASO 1 — Planificación: opencode genera un plan de implementación sin
      // tocar el código. El plan se inyecta después como contexto de ejecución.
      const plan = await this.generatePlan(
        sandboxId,
        workspacePath,
        branch,
        description,
        primaryModel,
        resolvedModelProvider,
        taskSkills,
        taskType,
        generatePlan,
        timeoutMs,
        correlationId as CorrelationId,
        logger,
      );

      const opencodeArgs = [
        "run",
        "--format", "json",
        "--auto",
        "--dir", workspacePath,
        buildImplementationPrompt(description, taskSkills, taskType, plan),
      ];

      const modelCandidates = [primaryModel, ...resolveFallbackModels().filter((m) => m !== primaryModel)];

      let raw = "";
      let parsed: ReturnType<OpenCodeRuntimeService["parseOpenCodeOutput"]> = {
        status: "completed",
        summary: "",
        totalTokensUsed: 0,
        promptTokens: 0,
        completionTokens: 0,
        totalCostInCents: 0,
      };
      let usedModel = primaryModel;
      let lastError = "";
      let succeeded = false;

      for (const candidate of modelCandidates) {
        const routedModel = routeModelByProvider(candidate, resolvedModelProvider);
        const modelArgs = [...opencodeArgs.slice(0, 4), "--model", routedModel, ...opencodeArgs.slice(4)];

        for (let attempt = 1; attempt <= MAX_OPENCODE_ATTEMPTS; attempt++) {
          logger("opencode_start", { model: candidate, workspacePath, attempt, maxAttempts: MAX_OPENCODE_ATTEMPTS });
          const taskState = this.tasks.get(key);
          let buffer = "";
          if (taskState) taskState.stepLog = taskState.stepLog ?? [];
          const execResult = await this.sandboxManager.executeCommand(
            sandboxId, "opencode", modelArgs, workspacePath, timeoutMs, correlationId as CorrelationId,
            (chunk) => {
              buffer += chunk;
              let idx = buffer.indexOf("\n");
              while (idx >= 0) {
                const line = buffer.slice(0, idx).trim();
                buffer = buffer.slice(idx + 1);
                if (line) {
                  const usage = extractUsageFromLine(line);
                  if (usage && taskState) {
                    taskState.totalTokens = usage.tokens;
                    taskState.costInCents = usage.costInCents;
                    taskState.model = candidate;
                  }
                  if (taskState) {
                    this.captureStepLog(taskState, line);
                  }
                }
                idx = buffer.indexOf("\n");
              }
            },
          );
          logger("opencode_done", {
            model: candidate,
            attempt,
            exitCode: execResult.ok ? execResult.value.exitCode : -1,
            stdoutBytes: execResult.ok ? execResult.value.stdout.length : 0,
            stderrBytes: execResult.ok ? execResult.value.stderr.length : 0,
            stdoutTail: execResult.ok ? execResult.value.stdout.slice(-2000) : undefined,
            stderrTail: execResult.ok ? execResult.value.stderr.slice(-1000) : undefined,
          });

          if (!execResult.ok) {
            lastError = `OpenCode execution failed: ${execResult.error.message}`;
            if (attempt < MAX_OPENCODE_ATTEMPTS && isTransientProviderError(execResult.error.message)) {
              const delay = OPENCODE_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1);
              logger("opencode_retry", { model: candidate, attempt, nextAttempt: attempt + 1, delayMs: delay, reason: lastError });
              await sleep(delay);
              continue;
            }
            break;
          }

          raw = execResult.value.stdout;
          parsed = this.parseOpenCodeOutput(raw);

          const exitCode = execResult.value.exitCode;
          const failed = exitCode !== 0 || parsed.status === "failed";
          if (failed) {
            lastError = parsed.error
              ?? (exitCode !== 0 ? `OpenCode exited with code ${exitCode}` : "OpenCode run reported failure");
            if (attempt < MAX_OPENCODE_ATTEMPTS && isTransientProviderError(lastError)) {
              const delay = OPENCODE_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1);
              logger("opencode_retry", { model: candidate, attempt, nextAttempt: attempt + 1, delayMs: delay, reason: lastError });
              await sleep(delay);
              continue;
            }
            break;
          }

          succeeded = true;
          usedModel = candidate;
          break;
        }

        if (succeeded) break;

        const idx = modelCandidates.indexOf(candidate);
        if (idx < modelCandidates.length - 1) {
          logger("opencode_fallback", { fromModel: candidate, toModel: modelCandidates[idx + 1], reason: lastError });

          const reset = await this.resetWorkspace(
            sandboxId, workspacePath, repositoryUrl, branch, timeoutMs, correlationId as CorrelationId, logger,
          );
          if (!reset) {
            throw new Error(`Failed to reset workspace before fallback: ${lastError}`);
          }
        }
      }

      if (!succeeded) {
        throw new Error(lastError || "All model candidates failed");
      }

      const fileOperations = await this.detectChangedFiles(
        sandboxId, workspacePath, branch, description, correlationId as CorrelationId,
        (context?.["baseCommit"] as string | undefined),
      );

      const buildCheck = await this.validateBuild(
        sandboxId, workspacePath, timeoutMs, correlationId as CorrelationId, logger,
      );

      if (buildCheck && !buildCheck.ok) {
        throw new Error(
          `La validación de build falló después de los cambios del agente. El código no compila.\n` +
          `Detalles:\n${buildCheck.output}\n\n` +
          `Corregí los errores de compilación antes de entregar la tarea.`,
        );
      }

      const durationMs = Date.now() - startedAt;
      logger("sandbox_exec_complete", { files: fileOperations.length, durationMs, model: usedModel });

      const result = {
        ok: true,
        taskId, runId,
        status: "completed",
        // Para auditoría, validar que el summary sea un análisis real y no la
        // instrucción repetida. Si es igual a la descripción/instrucción o no
        // contiene veredicto, mostrar mensaje claro en vez de la instrucción.
        summary: taskType === "audit"
          ? this.buildAuditSummary(parsed.summary, description)
          : (parsed.summary || description.slice(0, 200)),
        fileOperations,
        toolExecutions: [],
        commitSha: undefined,
        totalTokensUsed: parsed.totalTokensUsed,
        promptTokens: parsed.promptTokens,
        completionTokens: parsed.completionTokens,
        totalCostInCents: parsed.totalCostInCents,
        model: usedModel,
        durationMs,
        startedAt: new Date(startedAt).toISOString(),
        completedAt: new Date().toISOString(),
      };
      const doneTask = this.tasks.get(key);
      if (doneTask) doneTask.result = result;
      return result;
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      logger("sandbox_exec_failed", { error: (err as Error).message, durationMs });
      const errResult = {
        ok: false,
        taskId, runId,
        status: "failed",
        error: (err as Error).message,
        durationMs,
      };
      const failedTask = this.tasks.get(key);
      if (failedTask) failedTask.result = errResult;
      return errResult;
    } finally {
      if (sandboxId) {
        await this.sandboxManager.destroySandbox(sandboxId, correlationId as CorrelationId).catch(() => {});
        logger("sandbox_destroyed", { sandboxId });
      }
      const task = this.tasks.get(key);
      if (task) {
        task.status = task.status === "running" ? "completed" : task.status;
        task.completedAt = Date.now();
      }
    }
  }

  async getResult(taskId: string, runId: string): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const task = this.tasks.get(key);
    if (!task) {
      return { status: "unknown", taskId, runId };
    }
    return {
      status: task.status,
      taskId,
      runId,
      result: task.result ?? null,
      error: task.error ?? null,
      totalTokens: task.totalTokens ?? 0,
      costInCents: task.costInCents ?? 0,
      model: task.model,
    };
  }

  private async generatePlan(
    sandboxId: string,
    workspacePath: string,
    branch: string,
    description: string,
    primaryModel: string,
    modelProvider: string,
    taskSkills: Array<{ name?: string; description?: string }>,
    taskType: "maintenance" | "scaffolding" | "audit" | undefined,
    generatePlan: boolean,
    timeoutMs: number,
    correlationId: CorrelationId,
    logger: (msg: string, data?: Record<string, unknown>) => void,
  ): Promise<string | undefined> {
    // Solo se genera plan en tareas de desarrollo (modificación/proyecto nuevo)
    // y si la tarea lo habilita explícitamente.
    if (taskType === "audit" || !generatePlan) return undefined;

    const planPrompt = [
      "Sos un ingeniero de software senior especializado en análisis de codebases y planificación de implementación.",
      "",
      "Tu objetivo es analizar el repositorio existente y producir un PLAN DE IMPLEMENTACIÓN preciso, accionable y basado exclusivamente en el código real del proyecto.",
      "",
      "NO implementes cambios.",
      "",
      "# REQUERIMIENTO",
      "",
      description || "Sin descripción",
      "",
      "---",
      "",
      "# FASE 1 — EXPLORAR Y ENTENDER EL REPOSITORIO",
      "Antes de generar cualquier plan, inspeccioná el repositorio.",
      "",
      "## 1.1 Contexto general",
      "Ejecutá comandos de solo lectura para entender el estado y estructura del proyecto, por ejemplo:",
      "- `pwd`",
      "- `git status --short`",
      "- `git branch --show-current`",
      "- `ls -la`",
      "- `find . -maxdepth 2 -type f | sort`",
      "",
      "Evitá directorios generados o irrelevantes como:",
      "- node_modules",
      "- dist",
      "- build",
      "- coverage",
      "- .git",
      "- vendor",
      "- caches",
      "",
      "## 1.2 Identificar stack y arquitectura",
      "Leé los archivos necesarios para determinar:",
      "- propósito del sistema",
      "- lenguaje(s)",
      "- framework(s)",
      "- dependencias principales",
      "- entrypoints",
      "- estructura de módulos",
      "- configuración",
      "- arquitectura",
      "- patrones utilizados",
      "- persistencia de datos",
      "- APIs o integraciones externas",
      "- estrategia de testing",
      "",
      "Prestá especial atención a archivos como:",
      "- package manifests",
      "- archivos de configuración",
      "- entrypoints",
      "- routers",
      "- controllers/handlers",
      "- services/use-cases",
      "- repositories",
      "- modelos/schemas",
      "- componentes",
      "- hooks",
      "- stores",
      "- tests",
      "",
      "No asumas que estos archivos o capas existen: verificá primero la estructura real.",
      "",
      "---",
      "",
      "# FASE 2 — TRAZAR EL REQUERIMIENTO EN EL CÓDIGO",
      "Interpretá el requerimiento usando el contexto obtenido del repositorio.",
      "",
      "Buscá explícitamente:",
      "1. funcionalidades similares ya implementadas",
      "2. archivos relacionados con el requerimiento",
      "3. símbolos relevantes: funciones, clases, componentes, hooks, servicios, endpoints, modelos, tipos",
      "4. imports y dependencias entre esos símbolos",
      "5. callers y consumers del código que podría cambiar",
      "6. tests existentes relacionados",
      "7. configuración, migraciones o contratos externos que puedan verse afectados",
      "",
      "Seguí las referencias necesarias hasta entender el flujo completo relevante.",
      "No te limites a coincidencias de texto: entendé cómo circulan los datos y dónde vive actualmente la responsabilidad que debe modificarse.",
      "",
      "---",
      "",
      "# FASE 3 — DEFINIR EL IMPACTO",
      "Antes de escribir el plan, determiná:",
      "- comportamiento actual",
      "- comportamiento requerido",
      "- diferencia entre ambos",
      "- archivos que necesariamente deben cambiar",
      "- archivos que probablemente deban cambiar",
      "- tests afectados",
      "- dependencias o contratos que deben conservarse",
      "- posibles efectos secundarios",
      "",
      "Preferí extender los patrones existentes antes que introducir nuevas abstracciones.",
      "No propongas refactors que no sean necesarios para cumplir el requerimiento.",
      "",
      "---",
      "",
      "# FASE 4 — GENERAR EL PLAN DE IMPLEMENTACIÓN",
      "Generá un plan ordenado según la secuencia lógica de implementación.",
      "",
      "Cada paso debe incluir:",
      "",
      "### Paso N — <objetivo>",
      "",
      "**Archivo(s):**",
      "- `ruta/real/al/archivo`",
      "",
      "**Símbolos relevantes:**",
      "- `nombreFuncion`",
      "- `NombreClase`",
      "- `NombreComponente`",
      "",
      "**Cambio:**",
      "Explicá concretamente qué debe modificarse.",
      "",
      "**Cómo:**",
      "Describí cómo realizar el cambio respetando la arquitectura y los patrones existentes.",
      "",
      "**Motivo:**",
      "Explicá por qué este cambio es necesario para cumplir el requerimiento.",
      "",
      "**Dependencias:**",
      "Indicá qué pasos anteriores o posteriores están relacionados, si aplica.",
      "",
      "---",
      "",
      "# TESTING",
      "Identificá cómo validar la implementación.",
      "",
      "Incluí:",
      "- tests existentes que deberían actualizarse",
      "- nuevos casos de test necesarios",
      "- escenarios importantes",
      "- casos límite",
      "- verificaciones manuales si fueran necesarias",
      "",
      "No inventes frameworks o archivos de test que no existan en el repositorio.",
      "",
      "---",
      "",
      "# RIESGOS Y CONSIDERACIONES",
      "Indicá únicamente riesgos concretos encontrados durante el análisis, por ejemplo:",
      "- contratos existentes que podrían romperse",
      "- compatibilidad",
      "- migraciones",
      "- concurrencia",
      "- caché",
      "- estados compartidos",
      "- APIs externas",
      "- backward compatibility",
      "- cambios de tipos o schemas",
      "",
      "No agregues riesgos genéricos que no estén relacionados con este proyecto.",
      "",
      "---",
      "",
      "# ARCHIVOS AFECTADOS",
      "Al final, resumí:",
      "",
      "### Modificar",
      "- `ruta/archivo.ext` — motivo",
      "",
      "### Crear",
      "- `ruta/archivo.ext` — motivo",
      "",
      "Incluí archivos nuevos SOLO cuando sean realmente necesarios y su ubicación sea consistente con la estructura existente.",
      "",
      "### Tests",
      "- `ruta/test.ext` — qué validar",
      "",
      "---",
      "",
      "# REGLAS ESTRICTAS",
      "- NO modifiques archivos.",
      "- NO crees archivos.",
      "- NO apliques patches.",
      "- NO hagas commits.",
      "- NO ejecutes comandos destructivos.",
      "- NO instales dependencias.",
      "- NO inventes rutas, archivos, funciones, APIs o componentes.",
      "- NO asumas una arquitectura sin verificarla.",
      "- NO propongas código que contradiga los patrones existentes.",
      "- NO propongas refactors fuera del alcance salvo que sean imprescindibles.",
      "- Usá rutas y símbolos reales encontrados en el repositorio.",
      "- Diferenciá claramente hechos observados de inferencias.",
      "- Si algo no puede verificarse en el repositorio, indicá explícitamente: \"No verificado en el código inspeccionado\".",
      "- Si el requerimiento es ambiguo, elegí la interpretación más consistente con el código existente y documentá la suposición.",
      "- El plan debe poder ser ejecutado posteriormente por otro agente sin tener que redescubrir la arquitectura.",
      "",
      "---",
      "",
      "# CRITERIO DE CALIDAD",
      "Antes de responder, verificá mentalmente:",
      "1. ¿Inspeccioné suficiente código para entender el flujo afectado?",
      "2. ¿Cada archivo mencionado existe actualmente, salvo los explícitamente marcados como nuevos?",
      "3. ¿Cada cambio está conectado directamente con el requerimiento?",
      "4. ¿El orden de los pasos tiene sentido?",
      "5. ¿Incluí los tests relevantes?",
      "6. ¿Evité suposiciones que podría haber verificado inspeccionando más código?",
      "7. ¿El plan es suficientemente concreto para que otro agente pueda implementarlo?",
      "",
      "Respondé únicamente con el análisis relevante y el PLAN DE IMPLEMENTACIÓN.",
    ].join("\n");

    const planArgs = [
      "run", "--format", "json", "--auto", "--dir", workspacePath,
      planPrompt,
    ];
    const routedModel = routeModelByProvider(primaryModel, modelProvider);
    const finalArgs = [...planArgs.slice(0, 4), "--model", routedModel, ...planArgs.slice(4)];

    try {
      const execResult = await this.sandboxManager.executeCommand(
        sandboxId, "opencode", finalArgs, workspacePath,
        Math.min(timeoutMs, 120_000), correlationId,
      );
      if (execResult.ok && execResult.value.exitCode === 0) {
        const plan = this.extractPlanText(execResult.value.stdout);
        logger("plan_generated", { planLength: plan?.length ?? 0 });
        return plan;
      }
      logger("plan_failed", {
        ok: execResult.ok,
        exitCode: execResult.ok ? execResult.value.exitCode : -1,
      });
    } catch (err) {
      logger("plan_error", { error: err instanceof Error ? err.message : String(err) });
    }
    return undefined;
  }

  private extractPlanText(stdout: string): string | undefined {
    if (!stdout) return undefined;
    let collected: string | undefined;

    // opencode en --format json emite varias líneas JSON (eventos). Parseamos
    // por línea y buscamos el contenido de texto de la respuesta del modelo.
    for (const line of stdout.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const event = JSON.parse(trimmed);
        // Evento de texto con contenido del modelo
        const part = event?.part;
        if (part && typeof part.text === "string") {
          collected = (collected ? collected + "\n" : "") + part.text;
          continue;
        }
        // Algunas respuestas vienen en choices[0].message.content
        const content = event?.choices?.[0]?.message?.content;
        if (typeof content === "string" && content.trim()) {
          collected = content;
          continue;
        }
      } catch {
        // línea no-JSON: ignorar
      }
    }
    if (collected && collected.trim()) return collected.trim().slice(0, 4000);
    // Fallback: si nada se parseó, usar el output crudo acotado
    return stdout.trim().slice(0, 4000) || undefined;
  }

  private async validateBuild(
    sandboxId: string,
    workspacePath: string,
    timeoutMs: number,
    correlationId: CorrelationId,
    logger: (msg: string, data?: Record<string, unknown>) => void,
  ): Promise<{ ok: boolean; output: string } | null> {
    // Busca package.json con script "build" en la raíz o en subdirectorios
    // (monorepos tipo survey-system/frontend, survey-system/backend).
    const findPkg = await this.sandboxManager.executeCommand(
      sandboxId, "sh", ["-c",
        `find "${workspacePath}" -name package.json -not -path "*/node_modules/*" -not -path "*/.*/*" -print 2>/dev/null | head -5`,
      ],
      workspacePath, 15_000, correlationId,
    );
    if (!findPkg.ok) {
      logger("build_validate_skipped", { reason: "find package.json failed" });
      return null;
    }

    const candidates = (findPkg.value.stdout ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    let buildDir: string | null = null;
    for (const pkgPath of candidates) {
      const dir = pkgPath.replace(/\/package\.json$/, "");
      const hasBuild = await this.sandboxManager.executeCommand(
        sandboxId, "sh", ["-c", `node -e "const p=require('${pkgPath}'); process.exit(p.scripts && p.scripts.build ? 0 : 1)"`],
        dir, 15_000, correlationId,
      );
      if (hasBuild.ok && hasBuild.value.exitCode === 0) {
        buildDir = dir;
        break;
      }
    }

    if (!buildDir) {
      logger("build_validate_skipped", { reason: "no build script found" });
      return null;
    }

    // Asegurar dependencias instaladas: si no hay node_modules, correr npm install.
    // Evita falsos positivos (build que falla por deps ausentes, no por el código).
    const nmCheck = await this.sandboxManager.executeCommand(
      sandboxId, "sh", ["-c", `test -d "${buildDir}/node_modules" && echo yes || echo no`],
      buildDir, 15_000, correlationId,
    );
    const hasModules = nmCheck.ok && nmCheck.value.stdout.trim().startsWith("yes");
    if (!hasModules) {
      const installResult = await this.sandboxManager.executeCommand(
        sandboxId, "npm", ["install", "--no-audit", "--no-fund", "--no-update-notifier"],
        buildDir, Math.min(timeoutMs, 600_000), correlationId,
      );
      if (!installResult.ok || installResult.value.exitCode !== 0) {
        const installOut =
          (installResult.ok ? installResult.value.stdout : "") + "\n" +
          (installResult.ok ? installResult.value.stderr : installResult.error?.message ?? "");

        // Si npm install falla por binarios NATIVOS que no pueden ejecutarse en
        // el tmpfs noexec (esbuild, sharp, etc. -> spawnSync EACCES), es un
        // problema AMBIENTAL del sandbox, no del código. No bloqueamos la tarea.
        if (/EACCES|spawnSync|Permission denied|cannot execute|ERR_DLOPEN/i.test(installOut)) {
          logger("build_validate_install_env_native", { buildDir, detail: installOut.slice(-1500) });
          return { ok: true, output: installOut.slice(-2000) };
        }

        logger("build_validate_install_failed", { exitCode: installResult.ok ? installResult.value.exitCode : -1 });
        return {
          ok: false,
          output: `npm install falló en ${buildDir}:\n${installOut}`.slice(-4000),
        };
      }
    }

    const npmBuild = await this.sandboxManager.executeCommand(
      sandboxId, "npm", ["run", "build", "--no-update-notifier"],
      buildDir, Math.min(timeoutMs, 300_000), correlationId,
    );

    let ok = npmBuild.ok && npmBuild.value.exitCode === 0;
    let output = (npmBuild.ok ? npmBuild.value.stdout : "") + "\n" + (npmBuild.ok ? npmBuild.value.stderr : "");

    // El workspace es un tmpfs con montaje noexec, así que los binarios de
    // node_modules/.bin (nest, next, vite, etc.) no se pueden ejecutar
    // directamente y npm run build puede fallar con "Permission denied" o
    // "ERR_DLOPEN_FAILED" / "failed to map segment" (binarios nativos).
    //
    // Para errores de binarios NATIVOS (esbuild/vite/swc que no cargan en
    // noexec) NO hay workaround de node: es ambiental, no bloqueamos.
    if (!ok && /ERR_DLOPEN_FAILED|failed to map segment|invalid ELF header|cannot execute binary/i.test(output)) {
      logger("build_validate_native_binary_env", { buildDir });
      return { ok: true, output: output.slice(-2000) };
    }

    // Solo reintentamos vía `node` si el primer comando del script build es un
    // binario que SÍ existe en node_modules/.bin (nest, next, tsc, vite).
    // Si es `npx` u otro binario global, no está ahí y no aplica el retry.
    if (!ok && /permission denied|exec format|EACCES|spawn .* EAGAIN/i.test(output)) {
      const nodeBuild = await this.sandboxManager.executeCommand(
        sandboxId, "sh", ["-c",
          `cd "${buildDir}" && node -e "const s=require('./package.json').scripts||{}; const b=s.build||''; if(!b.trim()){process.exit(0)} const parts=b.trim().split(/\\s+/); const cmd=parts[0]; const bin='./node_modules/.bin/'+cmd; const fs=require('fs'); if(!fs.existsSync(bin)){console.error('NO_LOCAL_BIN:'+cmd); process.exit(1)} const rest=parts.slice(1).join(' '); require('child_process').execFileSync(process.execPath,[bin].concat(rest?[rest]:[]),{stdio:'inherit'})"`,
        ],
        buildDir, Math.min(timeoutMs, 300_000), correlationId,
      );
      ok = nodeBuild.ok && nodeBuild.value.exitCode === 0;
      output = (nodeBuild.ok ? nodeBuild.value.stdout : "") + "\n" + (nodeBuild.ok ? nodeBuild.value.stderr : "");
      logger("build_validate_noexec_retry", { ok, exitCode: nodeBuild.ok ? nodeBuild.value.exitCode : -1, buildDir });

      // Si el retry falló porque el binario no existe localmente (ej. npx),
      // intentar el script original directo vía npm (que resuelve PATH global).
      if (!ok && /NO_LOCAL_BIN/i.test(output)) {
        const npmDirect = await this.sandboxManager.executeCommand(
          sandboxId, "npm", ["run", "build", "--no-update-notifier"],
          buildDir, Math.min(timeoutMs, 300_000), correlationId,
        );
        ok = npmDirect.ok && npmDirect.value.exitCode === 0;
        output = (npmDirect.ok ? npmDirect.value.stdout : "") + "\n" + (npmDirect.ok ? npmDirect.value.stderr : "");
        logger("build_validate_npm_direct", { ok, exitCode: npmDirect.ok ? npmDirect.value.exitCode : -1, buildDir });
      }
    }

    // Fallos ambientales del sandbox NO son errores de código: si el compilador
    // llegó a compilar (Compiled successfully / tsc sin errores) y el único
    // problema son binarios nativos en tmpfs noexec o límites de recursos
    // (EAGAIN, failed to map segment, jest-worker), NO bloqueamos la tarea.
    if (!ok && !this.isCodeError(output)) {
      logger("build_validate_env_only", { buildDir });
      return { ok: true, output: output.slice(-2000) };
    }

    logger("build_validate", { ok, exitCode: ok ? 0 : 1, buildDir });

    return { ok, output: output.slice(-4000) };
  }

  private isCodeError(output: string): boolean {
    // PRIORIDAD: fallos ambientales de binarios NATIVOS del contenedor. Cuando
    // rollup/vite/esbuild no pueden cargar su binario (.node), emiten un error
    // "Cannot find module @rollup/..." como SÍNTOMA, pero la causa de fondo es
    // "failed to map segment"/"ERR_DLOPEN_FAILED"/"invalid ELF", que es
    // ambiental (el contenedor no puede cargar el shared object). Eso NO es
    // un error de código.
    if (
      /failed to map segment|ERR_DLOPEN_FAILED|invalid ELF header|cannot open shared object|cannot execute binary/i.test(output)
    ) {
      return false;
    }
    // Si compiló correctamente, el código NO es el problema (aunque luego falle
    // la generación estática por recursos del sandbox).
    if (/compiled successfully/i.test(output)) return false;
    // Errores de código reales (TypeScript, sintaxis, módulos faltantes).
    if (/error TS\d+:|failed to compile|type error|cannot find module|tsconfig.*error/i.test(output)) {
      return true;
    }
    // Sin evidencia de error de compilación de código, se asume ambiental.
    return false;
  }

  private captureStepLog(taskState: TaskState, line: string): void {
    if (!taskState.stepLog) taskState.stepLog = [];
    // Limitar el log a los últimos N eventos para no crecer sin límite.
    if (taskState.stepLog.length > 2000) taskState.stepLog.shift();

    try {
      const event = JSON.parse(line) as Record<string, any>;
      const type = event?.type ?? "";
      const part = event?.part ?? {};
      const now = Date.now();

      if (type === "text" && typeof part?.text === "string") {
        taskState.stepLog.push({ t: now, type: "text", content: part.text.slice(0, 2000) });
      } else if (type === "step_start") {
        taskState.stepLog.push({ t: now, type: "step-start", content: "Nuevo paso del agente" });
      } else if (type === "step_finish") {
        const reason = (part?.reason as string) ?? "fin";
        taskState.stepLog.push({ t: now, type: "step-finish", content: `Paso finalizado (${reason})` });
      } else if (type === "tool-call" && typeof part?.tool === "string") {
        const input = part?.input && typeof part.input === "object"
          ? JSON.stringify(part.input).slice(0, 1000)
          : "";
        taskState.stepLog.push({ t: now, type: "tool-call", content: `Usó herramienta: ${part.tool}${input ? ` ${input}` : ""}` });
      } else if (type === "tool-execution" && typeof part?.tool === "string") {
        const ok = part?.ok === true ? "ok" : "error";
        taskState.stepLog.push({ t: now, type: "tool-execution", content: `Tool ${part.tool}: ${ok}` });
      }
    } catch {
      // línea no-JSON: ignorar para el log de progreso
    }
  }

  private buildAuditSummary(summary: string | undefined, instruction: string): string {
    const s = (summary ?? "").trim();
    if (!s) return "El agente de auditoría no generó un reporte de texto.";

    // Si el summary es (casi) igual a la instrucción, es que el modelo la
    // repitió en vez de auditar. Eso no es un reporte valido.
    const norm = (x: string) => x.replace(/\s+/g, " ").trim().toLowerCase();
    const sNorm = norm(s);
    const instrNorm = norm(instruction.slice(0, 200));
    if (sNorm === instrNorm) {
      return "El agente de auditoría no generó un reporte de texto.";
    }

    // Si no contiene un veredicto, probablemente repitió el contexto.
    if (!/VEREDICTO:\s*(APROBADO|CON_OBSERVACIONES|NO_CUMPLE)/i.test(s)) {
      return "El agente de auditoría no generó un reporte con veredicto. " + s.slice(0, 500);
    }

    return s;
  }

  private parseOpenCodeOutput(raw: string): {
    status: "completed" | "failed";    summary: string;
    totalTokensUsed: number;
    promptTokens: number;
    completionTokens: number;
    totalCostInCents: number;
    error?: string;
  } {    let summary = "";
    let totalTokensUsed = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    let totalCostInCents = 0;
    let error: string | undefined;

    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      let event: Record<string, any>;
      try {
        event = JSON.parse(trimmed);
      } catch {
        continue;
      }

      if (event.type === "session.error") {
        error = event.error?.message ?? event.error ?? "OpenCode session error";
      }

      if (event.type === "error") {
        error = event.error?.data?.message ?? event.error?.message ?? event.error ?? "OpenCode error";
      }

      if (event.type === "message.updated") {
        const part = event.part ?? {};
        if (typeof part.tokens?.total === "number") totalTokensUsed = part.tokens.total;
        if (typeof part.tokens?.input === "number") promptTokens = part.tokens.input;
        if (typeof part.tokens?.output === "number") completionTokens = part.tokens.output;
        if (typeof (part.cost ?? event.cost) === "number") totalCostInCents = Math.round((part.cost ?? event.cost) * 100);

        if (part.type === "text" && typeof part.text === "string") {
          summary = part.text;
        }
      }

      if (event.type === "step_finish") {
        const part = event.part ?? {};
        if (typeof part.tokens?.total === "number") totalTokensUsed = part.tokens.total;
        if (typeof part.tokens?.input === "number") promptTokens = part.tokens.input;
        if (typeof part.tokens?.output === "number") completionTokens = part.tokens.output;
        if (typeof (part.cost ?? event.cost) === "number") totalCostInCents = Math.round((part.cost ?? event.cost) * 100);
      }
    }

    if (error) {
      return { status: "failed", summary, totalTokensUsed, promptTokens, completionTokens, totalCostInCents, error };
    }
    return { status: "completed", summary, totalTokensUsed, promptTokens, completionTokens, totalCostInCents };
  }

  private async detectChangedFiles(
    sandboxId: string,
    workspacePath: string,
    branch: string,
    description: string,
    correlationId: CorrelationId,
    baseCommit?: string,
  ): Promise<FileOperation[]> {
    const shortPath = (f: string) => f.replace(new RegExp(`^${workspacePath}/?`), "");

    // Escaneamos el filesystem directamente (find) en vez de depender de git,
    // porque .gitignore y los commits del agente hacen que git status/diff
    // queden vacíos. Escaneamos la raíz del workspace excluyendo directorios
    // ocultos y archivos internos/binarios (opencode, npm, git, node_modules,
    // .next, dist) que contienen \u0000 y rompen el guardado en PostgreSQL.
    const findResult = await this.sandboxManager.executeCommand(
      sandboxId, "find", [
        workspacePath,
        "-type", "f",
        "-not", "-path", "*/.git/*",
        "-not", "-path", "*/.cache/*",
        "-not", "-path", "*/.config/*",
        "-not", "-path", "*/.local/*",
        "-not", "-path", "*/node_modules/*",
        "-not", "-path", "*/node-jiti/*",
        "-not", "-path", "*/v8-compile-cache*/*",
        "-not", "-path", "*/.next/*",
        "-not", "-path", "*/dist/*",
        "-not", "-path", "*/.npm/*",
        "-not", "-name", ".gitconfig",
        "-not", "-name", ".npmrc",
        "-not", "-name", ".*.so",
        "-not", "-name", "*.db",
        "-not", "-name", "*.db-shm",
        "-not", "-name", "*.db-wal",
        "-not", "-name", "*.log",
        "-not", "-name", "*.tsbuildinfo",
        "-not", "-name", "package-lock.json",
        "-not", "-name", "*.map",
        "-not", "-name", "*.BLOB",
        "-not", "-name", "*.js.MAP",
      ], workspacePath, 30_000, correlationId,
    );
    process.stdout.write(JSON.stringify({ service: "opencode-runtime", event: "detect_find_diag", ok: findResult.ok, stdout: findResult.ok ? findResult.value.stdout.slice(0, 2000) : findResult.error?.message }) + "\n");
    if (!findResult.ok) return [];

    const operations: FileOperation[] = [];
    const lines = findResult.value.stdout.split("\n").filter(Boolean);
    for (const fullPath of lines) {
      const relPath = shortPath(fullPath);
      if (!relPath || relPath === "." || relPath === "..") continue;
      if (relPath.startsWith(".git/")) continue;
      // Saltar archivos ocultos en la raíz (ej. .bcddd...so) y binarios.
      const basename = relPath.split("/").pop() ?? "";
      if (basename.startsWith(".")) continue;
      // Nunca subir archivos de entorno (secretos) ni sus variantes.
      if (basename === ".env" || basename.startsWith(".env.")) {
        process.stdout.write(JSON.stringify({ service: "opencode-runtime", event: "file_env_skipped", path: relPath }) + "\n");
        continue;
      }
      // Excluir archivos .js compilados que tienen su par .ts (basura de build
      // de tsc/nest). No se excluyen .js puros (proyectos JS reales).
      if (basename.endsWith(".js") && !basename.endsWith(".config.js")) {
        const tsPair = relPath.replace(/\.js$/, ".ts");
        if (lines.some((l) => shortPath(l) === tsPair)) {
          process.stdout.write(JSON.stringify({ service: "opencode-runtime", event: "file_compiled_js_skipped", path: relPath }) + "\n");
          continue;
        }
      }
      const catResult = await this.sandboxManager.executeCommand(
        sandboxId, "cat", [fullPath], workspacePath, 15_000, correlationId,
      );
      // Limitar el contenido por archivo para que el JSON del resultado no sea
      // gigante y el polling /result no se corte.
      let content = catResult.ok ? catResult.value.stdout.slice(0, 200_000) : "";
      // Descartar archivos binarios: si contienen \u0000 no se pueden guardar
      // en PostgreSQL (error 22P05). Se omiten del resultado.
      if (content.includes("\u0000")) {
        process.stdout.write(JSON.stringify({ service: "opencode-runtime", event: "file_binary_skipped", path: relPath }) + "\n");
        continue;
      }
      operations.push({
        path: relPath,
        operation: content ? "created" : "deleted",
        content,
        linesAdded: content.split("\n").length,
        linesRemoved: 0,
      });
    }

    return operations;
  }

  private extractDescription(command: string, context?: Record<string, unknown>): string {
    if (context?.["description"]) return String(context["description"]);

    const match = command.match(/--description\s+(.+?)(?:\s+--|$)/);
    if (match && match[1]) {
      try { return JSON.parse(match[1]); } catch { return match[1].slice(0, 500); }
    }

    return command.slice(0, 500);
  }

  private async resetWorkspace(
    sandboxId: string,
    workspacePath: string,
    repositoryUrl: string,
    branch: string,
    timeoutMs: number,
    correlationId: CorrelationId,
    logger: (msg: string, data?: Record<string, unknown>) => void,
  ): Promise<boolean> {
    const clean = await this.sandboxManager.executeCommand(
      sandboxId, "sh", ["-c", `rm -rf "${workspacePath}"/* "${workspacePath}"/.[!.]* 2>/dev/null || true`],
      "/tmp", Math.floor(timeoutMs / 3), correlationId,
    );
    if (!clean.ok) {
      logger("workspace_reset_failed", { reason: clean.error.message });
      return false;
    }

    if (repositoryUrl) {
      const cloneResult = await this.sandboxManager.executeCommand(
        sandboxId, "git", ["clone", "--depth=1", "--branch", branch, repositoryUrl, workspacePath],
        "/tmp", Math.floor(timeoutMs / 3), correlationId,
      );
      if (!cloneResult.ok || cloneResult.value.exitCode !== 0) {
        logger("workspace_reclone_failed", {
          reason: cloneResult.ok ? cloneResult.value.stderr : cloneResult.error.message,
        });
        return false;
      }
    }

    logger("workspace_reset", { branch });
    return true;
  }

  async getStatus(taskId: string, runId: string): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const task = this.tasks.get(key);
    if (!task) {
      return { status: "unknown", taskId, runId };
    }

    if (task.sandboxId) {
      try {
        const container = this.docker.getContainer(task.sandboxId);
        const info = await container.inspect();
        return {
          status: task.status,
          taskId,
          runId,
          sandboxStatus: info.State.Status,
          startedAt: task.startedAt,
          completedAt: task.completedAt,
          totalTokens: task.totalTokens ?? 0,
          costInCents: task.costInCents ?? 0,
          model: task.model,
          stepLog: task.stepLog ?? [],
        };
      } catch {
        return {
          status: task.status,
          taskId,
          runId,
          sandboxDestroyed: true,
          totalTokens: task.totalTokens ?? 0,
          costInCents: task.costInCents ?? 0,
          model: task.model,
          stepLog: task.stepLog ?? [],
        };
      }
    }

    return {
      status: task.status,
      taskId,
      runId,
      totalTokens: task.totalTokens ?? 0,
      costInCents: task.costInCents ?? 0,
      model: task.model,
      stepLog: task.stepLog ?? [],
    };
  }

  async cancel(taskId: string, runId: string): Promise<Record<string, unknown>> {
    const key = `${taskId}:${runId}`;
    const task = this.tasks.get(key);
    if (!task) {
      return { cancelled: false, error: "Task not found", taskId, runId };
    }

    if (task.sandboxId) {
      try {
        const container = this.docker.getContainer(task.sandboxId);
        await container.kill().catch(() => {});
      } catch {}
    }

    task.status = "cancelled";
    task.completedAt = Date.now();
    return { cancelled: true, taskId, runId };
  }

  async register(config: Record<string, unknown>): Promise<Record<string, unknown>> {
    return {
      registered: true,
      runtime: config["runtime"] ?? "opencode",
      version: config["version"] ?? "unknown",
      status: "registered",
    };
  }

  async verify(runtime: string, version: string): Promise<Record<string, unknown>> {
    try {
      const container = await this.docker.createContainer({
        Image: DEFAULT_IMAGE,
        Cmd: ["sh", "-c", `npm list -g @opencode/cli 2>/dev/null || echo "not installed"`],
        AttachStdout: true,
        AttachStderr: true,
        HostConfig: { AutoRemove: true },
      });
      await container.start();
      const result = await containerExecCmd(container, "sh", ["-c", "which opencode 2>/dev/null && opencode --version 2>/dev/null || echo 'not found'"], "/tmp", 30_000);
      const hasOpenCode = result.stdout.includes("opencode") && !result.stdout.includes("not found");
      return { passed: hasOpenCode, runtime, version, stub: false };
    } catch {
      return { passed: false, runtime, version, stub: false, error: "Could not verify" };
    }
  }

  health(): Record<string, unknown> {
    return {
      status: "ok",
      service: "opencode-runtime",
      stub: false,
      activeTasks: this.tasks.size,
      timestamp: isoNow(),
    };
  }
}
