/**
 * Nivel de confianza asignado a una información recuperada
 * desde memoria, RAG, embeddings o fuentes externas.
 */
export enum ConfidenceLevel {
  /** Alta — fuente verificada, consistente, reciente */
  High = "high",

  /** Media — fuente razonable pero con posibles discrepancias */
  Medium = "medium",

  /** Baja — fuente débil, datos parciales o inferidos */
  Low = "low",

  /** Incierto — no se puede determinar la confiabilidad */
  Uncertain = "uncertain",
}

/**
 * Mapa de pesos numéricos para ordenamiento por confianza.
 * Mayor peso = mayor prioridad en resultados.
 */
export const CONFIDENCE_WEIGHTS: Record<ConfidenceLevel, number> = {
  [ConfidenceLevel.High]: 100,
  [ConfidenceLevel.Medium]: 60,
  [ConfidenceLevel.Low]: 30,
  [ConfidenceLevel.Uncertain]: 0,
};

/**
 * Umbral mínimo de confianza para que un resultado sea incluido
 * en el contexto entregado al modelo.
 */
export const MIN_CONFIDENCE_THRESHOLD: ConfidenceLevel = ConfidenceLevel.Low;
