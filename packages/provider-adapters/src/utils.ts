import type {
  CostInCents,
  CostRecord,
  TokenUsage,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T>(error: Error): Result<T> {
  return { ok: false, error };
}

export function errMessage<T>(message: string): Result<T> {
  return err(new AppError("PROVIDER_ERROR", message));
}

export function computeCost(
  modelId: string,
  providerId: string,
  usage: TokenUsage,
  inputPricePerMill: number,
  outputPricePerMill: number,
): CostRecord {
  const promptCost = (usage.promptTokens / 1_000_000) * inputPricePerMill * 100;
  const completionCost =
    (usage.completionTokens / 1_000_000) * outputPricePerMill * 100;
  const costInCents = (promptCost + completionCost) as CostInCents;

  return {
    modelId,
    providerId,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    totalTokens: usage.totalTokens,
    costInCents,
  };
}

export function sanitizeHeadersForLog(
  headers: Record<string, string>,
): Record<string, string> {
  const copy = { ...headers };
  if (copy.Authorization) {
    copy.Authorization = "Bearer sk-***";
  }
  if (copy["api-key"]) {
    copy["api-key"] = "***";
  }
  if (copy["x-api-key"]) {
    copy["x-api-key"] = "***";
  }
  return copy;
}

export function isError(error: unknown): error is Error {
  return error instanceof Error;
}

export function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(String(error));
}
