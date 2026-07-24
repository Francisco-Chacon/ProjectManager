/**
 * Máquina de estados para requerimientos funcionales.
 *
 * Transiciones:
 *   draft → review
 *   review → approved | rejected
 *   approved → in_progress
 *   in_progress → completed
 *   completed → archived
 *   rejected → draft (rework)
 */

/** Estados posibles de un requerimiento */
export enum RequirementState {
  Draft = "draft",
  Review = "review",
  Approved = "approved",
  Rejected = "rejected",
  InProgress = "in_progress",
  Completed = "completed",
  Archived = "archived",
}

/** Transiciones válidas desde cada estado */
export const REQUIREMENT_TRANSITIONS: Record<
  RequirementState,
  RequirementState[]
> = {
  [RequirementState.Draft]: [RequirementState.Review],
  [RequirementState.Review]: [
    RequirementState.Approved,
    RequirementState.Rejected,
  ],
  [RequirementState.Approved]: [RequirementState.InProgress],
  [RequirementState.Rejected]: [RequirementState.Draft],
  [RequirementState.InProgress]: [RequirementState.Completed],
  [RequirementState.Completed]: [RequirementState.Archived],
  [RequirementState.Archived]: [],
};

/**
 * Verifica si una transición es válida según la máquina de estados.
 */
export function isValidRequirementTransition(
  from: RequirementState,
  to: RequirementState,
): boolean {
  return REQUIREMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Estados que permiten edición del contenido del requerimiento */
export const REQUIREMENT_EDITABLE_STATES: RequirementState[] = [
  RequirementState.Draft,
  RequirementState.Review,
  RequirementState.Rejected,
];

/** Estados terminales — el requerimiento no puede volver a un estado activo */
export const REQUIREMENT_TERMINAL_STATES: RequirementState[] = [
  RequirementState.Archived,
];
