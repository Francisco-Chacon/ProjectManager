/**
 * Máquina de estados para el ciclo de vida de memorias Engram.
 *
 * Transiciones:
 *   captured → classified → normalized → approved → indexed → archived → expired
 *
 * La memoria nunca puede saltar etapas.
 * El archivado y expiración son terminales.
 */

/** Estados del ciclo de vida de una memoria */
export enum MemoryLifecycleState {
  Captured = "captured",
  Classified = "classified",
  Normalized = "normalized",
  Approved = "approved",
  Indexed = "indexed",
  Archived = "archived",
  Expired = "expired",
}

/** Transiciones válidas — estrictamente secuenciales */
export const MEMORY_LIFECYCLE_TRANSITIONS: Record<
  MemoryLifecycleState,
  MemoryLifecycleState[]
> = {
  [MemoryLifecycleState.Captured]: [MemoryLifecycleState.Classified],
  [MemoryLifecycleState.Classified]: [MemoryLifecycleState.Normalized],
  [MemoryLifecycleState.Normalized]: [MemoryLifecycleState.Approved],
  [MemoryLifecycleState.Approved]: [MemoryLifecycleState.Indexed],
  [MemoryLifecycleState.Indexed]: [MemoryLifecycleState.Archived],
  [MemoryLifecycleState.Archived]: [MemoryLifecycleState.Expired],
  [MemoryLifecycleState.Expired]: [],
};

/**
 * Verifica si una transición es válida según la máquina de estados.
 */
export function isValidMemoryLifecycleTransition(
  from: MemoryLifecycleState,
  to: MemoryLifecycleState,
): boolean {
  return MEMORY_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Estados en los que una memoria puede ser recuperada por el sistema RAG */
export const MEMORY_RETRIEVABLE_STATES: MemoryLifecycleState[] = [
  MemoryLifecycleState.Indexed,
  MemoryLifecycleState.Approved,
];

/** Estados en los que una memoria aún puede ser editada */
export const MEMORY_EDITABLE_STATES: MemoryLifecycleState[] = [
  MemoryLifecycleState.Captured,
  MemoryLifecycleState.Classified,
  MemoryLifecycleState.Normalized,
];

/** Estados terminales — la memoria ya no es relevante operativamente */
export const MEMORY_TERMINAL_STATES: MemoryLifecycleState[] = [
  MemoryLifecycleState.Archived,
  MemoryLifecycleState.Expired,
];
