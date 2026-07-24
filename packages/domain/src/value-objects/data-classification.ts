import { DataClassification as ContractsDataClassification } from "@inverai/contracts";

/**
 * Nivel de clasificación de datos.
 * Determina controles de acceso, cifrado, retención y residencia.
 * Re-exporta el enum base de @inverai/contracts para mantener
 * única fuente de verdad.
 */
export { DataClassification } from "@inverai/contracts";

/** Mapa de etiquetas legibles en español */
export const DATA_CLASSIFICATION_LABELS: Record<
  ContractsDataClassification,
  string
> = {
  [ContractsDataClassification.Public]: "Público",
  [ContractsDataClassification.Internal]: "Interno",
  [ContractsDataClassification.Confidential]: "Confidencial",
  [ContractsDataClassification.Restricted]: "Restringido",
};

/** Niveles que requieren cifrado en reposo adicional */
export const ENCRYPTION_REQUIRED: ContractsDataClassification[] = [
  ContractsDataClassification.Confidential,
  ContractsDataClassification.Restricted,
];

/** Niveles que permiten residencia en nube pública sin restricciones */
export const PUBLIC_CLOUD_ALLOWED: ContractsDataClassification[] = [
  ContractsDataClassification.Public,
  ContractsDataClassification.Internal,
];
