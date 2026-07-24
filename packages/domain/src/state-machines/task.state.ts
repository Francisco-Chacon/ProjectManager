/**
 * Máquina de estados para tareas de ejecución.
 *
 * Flujo normal:
 *   queued → preparing → running → validating → delivering → success
 *
 * Desde cualquier estado (excepto terminales):
 *   → failed
 *   → cancelled
 */

/** Estados posibles de una tarea */
export enum TaskState {
  Queued = "queued",
  Preparing = "preparing",
  Running = "running",
  Validating = "validating",
  Delivering = "delivering",
  Success = "success",
  Failed = "failed",
  Cancelled = "cancelled",
}

/** Transiciones válidas desde cada estado */
export const TASK_TRANSITIONS: Record<TaskState, TaskState[]> = {
  [TaskState.Queued]: [
    TaskState.Preparing,
    TaskState.Failed,
    TaskState.Cancelled,
  ],
  [TaskState.Preparing]: [
    TaskState.Running,
    TaskState.Failed,
    TaskState.Cancelled,
  ],
  [TaskState.Running]: [
    TaskState.Validating,
    TaskState.Failed,
    TaskState.Cancelled,
  ],
  [TaskState.Validating]: [
    TaskState.Delivering,
    TaskState.Failed,
    TaskState.Cancelled,
  ],
  [TaskState.Delivering]: [
    TaskState.Success,
    TaskState.Failed,
    TaskState.Cancelled,
  ],
  [TaskState.Success]: [],
  [TaskState.Failed]: [],
  [TaskState.Cancelled]: [],
};

/**
 * Verifica si una transición es válida según la máquina de estados.
 */
export function isValidTaskTransition(
  from: TaskState,
  to: TaskState,
): boolean {
  return TASK_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Estados activos — la tarea está en ejecución */
export const TASK_ACTIVE_STATES: TaskState[] = [
  TaskState.Queued,
  TaskState.Preparing,
  TaskState.Running,
  TaskState.Validating,
  TaskState.Delivering,
];

/** Estados terminales — la tarea ya terminó (bien o mal) */
export const TASK_TERMINAL_STATES: TaskState[] = [
  TaskState.Success,
  TaskState.Failed,
  TaskState.Cancelled,
];

/** Estados que indican fallo o cancelación */
export const TASK_FAILURE_STATES: TaskState[] = [
  TaskState.Failed,
  TaskState.Cancelled,
];
