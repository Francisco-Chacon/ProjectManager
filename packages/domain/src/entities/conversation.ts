import type { OrgId, ProjectId, UserId } from "@inverai/contracts";
import type { Message } from "./message.js";

/**
 * Estados de una conversación.
 */
export type ConversationStatus = "active" | "archived" | "closed";

/**
 * Entidad: Conversación.
 * Agrupa mensajes entre un usuario y la plataforma dentro de un proyecto.
 * Es el punto de entrada para requerimientos informales.
 */
export interface Conversation {
  readonly id: string;

  /** Organización propietaria */
  readonly orgId: OrgId;

  /** Proyecto asociado */
  readonly projectId: ProjectId;

  /** Usuario que inició la conversación */
  readonly userId: UserId;

  /** Título descriptivo (puede ser generado por IA) */
  readonly title: string;

  /** Estado actual de la conversación */
  readonly status: ConversationStatus;

  /** Mensajes que componen la conversación */
  readonly messages: Message[];

  /** Timestamp de creación */
  readonly createdAt: string;

  /** Timestamp de última actividad */
  readonly updatedAt: string;
}
