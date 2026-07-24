import type { CostInCents } from "@inverai/contracts";

/**
 * Valor monetario con precisión decimal para costos de modelos y operaciones.
 * La fuente de verdad para cálculos financieros es `amountInCents` (entero).
 */
export interface Cost {
  /** Costo en la unidad fraccionaria mínima (centavos de USD) */
  readonly amountInCents: CostInCents;

  /** Representación decimal para display (ej: 0.0150) */
  readonly amountDecimal: number;

  /** Código ISO 4217 de la moneda (ej: "USD", "EUR") */
  readonly currency: string;

  /** Cantidad total de tokens consumidos en esta operación */
  readonly totalTokens: number;

  /** Identificador del modelo que generó este costo */
  readonly modelName: string;

  /** Timestamp ISO-8601 del momento en que se registró el costo */
  readonly recordedAt: string;
}

/**
 * Crea un valor Cost a partir de centavos enteros.
 * Útil para evitar errores de redondeo con punto flotante.
 */
export function costFromCents(
  amountInCents: CostInCents,
  totalTokens: number,
  modelName: string,
  currency = "USD",
): Cost {
  return {
    amountInCents,
    amountDecimal: amountInCents / 100,
    currency,
    totalTokens,
    modelName,
    recordedAt: new Date().toISOString(),
  };
}

/** Costo cero — valor inicial o placeholder */
export const ZERO_COST: Cost = {
  amountInCents: 0 as CostInCents,
  amountDecimal: 0,
  currency: "USD",
  totalTokens: 0,
  modelName: "none",
  recordedAt: new Date(0).toISOString(),
};
