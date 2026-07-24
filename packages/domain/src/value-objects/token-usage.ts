/**
 * Desglose de tokens consumidos en una invocación a modelo.
 * Los valores son cantidades enteras reportadas por el proveedor.
 */
export interface TokenUsage {
  /** Tokens del prompt (entrada) */
  readonly promptTokens: number;

  /** Tokens de la completación (salida) */
  readonly completionTokens: number;

  /** Total de tokens (prompt + completion) */
  readonly totalTokens: number;

  /** Tokens de razonamiento, si el modelo los reporta por separado */
  readonly reasoningTokens?: number;

  /** Tokens cacheados reutilizados — reducen costo */
  readonly cachedTokens?: number;
}

/** TokenUsage vacío — sin consumo */
export const ZERO_TOKEN_USAGE: TokenUsage = {
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
};

/**
 * Suma dos TokenUsage. Útil para acumular consumo entre
 * múltiples invocaciones dentro de una misma ejecución.
 */
export function sumTokenUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens,
    reasoningTokens:
      a.reasoningTokens !== undefined || b.reasoningTokens !== undefined
        ? (a.reasoningTokens ?? 0) + (b.reasoningTokens ?? 0)
        : undefined,
    cachedTokens:
      a.cachedTokens !== undefined || b.cachedTokens !== undefined
        ? (a.cachedTokens ?? 0) + (b.cachedTokens ?? 0)
        : undefined,
  };
}
