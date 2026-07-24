/**
 * Estados de aprobación aplicables a skills, componentes,
 * y cualquier entidad que requiera revisión humana.
 */
export enum ApprovalStatus {
  /** Pendiente de revisión inicial */
  Pending = "pending",

  /** En revisión por un revisor autorizado */
  InReview = "in_review",

  /** Aprobado y listo para uso */
  Approved = "approved",

  /** Rechazado con comentarios */
  Rejected = "rejected",

  /** Aprobado pero temporalmente deshabilitado */
  Disabled = "disabled",

  /** Archivado — no se usa activamente pero se conserva */
  Archived = "archived",
}

/**
 * Transiciones válidas del flujo de aprobación.
 * Cada clave indica los estados destino permitidos desde el estado origen.
 */
export const APPROVAL_TRANSITIONS: Record<ApprovalStatus, ApprovalStatus[]> = {
  [ApprovalStatus.Pending]: [ApprovalStatus.InReview],
  [ApprovalStatus.InReview]: [ApprovalStatus.Approved, ApprovalStatus.Rejected],
  [ApprovalStatus.Approved]: [ApprovalStatus.Disabled, ApprovalStatus.Archived],
  [ApprovalStatus.Rejected]: [ApprovalStatus.Pending, ApprovalStatus.Archived],
  [ApprovalStatus.Disabled]: [ApprovalStatus.Approved, ApprovalStatus.Archived],
  [ApprovalStatus.Archived]: [],
};
