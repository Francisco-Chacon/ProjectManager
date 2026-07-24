/**
 * Tipos de memoria del sistema Engram.
 * Cada tipo representa una categoría cognitiva diferente dentro
 * del ciclo de vida de la memoria persistente de la plataforma.
 */
export enum MemoryType {
  /** Memoria de corto plazo durante una ejecución */
  Trabajo = "trabajo",

  /** Eventos y experiencias temporales de una sesión o tarea */
  Episodica = "episodica",

  /** Hechos, conceptos y conocimiento declarativo */
  Semantica = "semantica",

  /** Procedimientos, flujos, skills y know-how */
  Procedimental = "procedimental",

  /** Conocimiento agregado a nivel organización */
  Organizacional = "organizacional",

  /** Decisiones de arquitectura, tecnología y diseño */
  Decision = "decision",
}

/** Etiquetas legibles para cada tipo de memoria */
export const MEMORY_TYPE_LABELS: Record<MemoryType, string> = {
  [MemoryType.Trabajo]: "Memoria de trabajo",
  [MemoryType.Episodica]: "Memoria episódica",
  [MemoryType.Semantica]: "Memoria semántica",
  [MemoryType.Procedimental]: "Memoria procedimental",
  [MemoryType.Organizacional]: "Memoria organizacional",
  [MemoryType.Decision]: "Memoria de decisiones",
};
