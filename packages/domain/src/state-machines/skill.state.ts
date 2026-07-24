/**
 * Máquina de estados para skills de la plataforma.
 *
 * Transiciones:
 *   draft → review
 *   review → approved | draft (rework)
 *   approved → disabled
 *   disabled → approved (re-enable) | archived
 *
 * SkillOpt solo puede producir skills en estado draft.
 * La publicación requiere revisión humana y aprobación.
 */

/** Estados posibles de una skill */
export enum SkillState {
  Draft = "draft",
  Review = "review",
  Approved = "approved",
  Disabled = "disabled",
  Archived = "archived",
}

/** Transiciones válidas desde cada estado */
export const SKILL_TRANSITIONS: Record<SkillState, SkillState[]> = {
  [SkillState.Draft]: [SkillState.Review],
  [SkillState.Review]: [SkillState.Approved, SkillState.Draft],
  [SkillState.Approved]: [SkillState.Disabled],
  [SkillState.Disabled]: [SkillState.Approved, SkillState.Archived],
  [SkillState.Archived]: [],
};

/**
 * Verifica si una transición es válida según la máquina de estados.
 */
export function isValidSkillTransition(
  from: SkillState,
  to: SkillState,
): boolean {
  return SKILL_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Estados en los que la skill es usable por agentes en ejecución */
export const SKILL_USABLE_STATES: SkillState[] = [SkillState.Approved];

/** Estados en los que la skill puede ser editada */
export const SKILL_EDITABLE_STATES: SkillState[] = [
  SkillState.Draft,
  SkillState.Review,
];

/** Estados terminales */
export const SKILL_TERMINAL_STATES: SkillState[] = [SkillState.Archived];

/** Estados que SkillOpt puede producir como salida */
export const SKILLOPT_OUTPUT_STATES: SkillState[] = [SkillState.Draft];
