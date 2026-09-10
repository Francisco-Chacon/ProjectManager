export const AI_DEFAULTS = {
  chat: process.env["AI_CHAT_MODEL"] ?? "",
  chatMaxTokens: Number(process.env["AI_CHAT_MAX_TOKENS"] ?? 4096),
  chatTemperature: Number(process.env["AI_CHAT_TEMPERATURE"] ?? 0.7),

  embedding: process.env["AI_EMBEDDING_MODEL"] ?? "",
  embeddingProvider: process.env["AI_EMBEDDING_PROVIDER"] ?? "",

  transcription: process.env["AI_TRANSCRIPTION_MODEL"] ?? "",
  transcriptionProvider: process.env["AI_TRANSCRIPTION_PROVIDER"] ?? "",

  requirementGeneration: {
    model: process.env["AI_REQUIREMENT_MODEL"] ?? "",
    maxTokens: Number(process.env["AI_REQUIREMENT_MAX_TOKENS"] ?? 1024),
    temperature: Number(process.env["AI_REQUIREMENT_TEMPERATURE"] ?? 0.3),
  },
} as const;

export function getModelCostCents(model: string): number {
  if (!process.env["AI_MODEL_COSTS"]) return 1.0;
  try {
    const costs = JSON.parse(process.env["AI_MODEL_COSTS"]) as Record<string, number>;
    return costs[model] ?? 1.0;
  } catch {
    return 1.0;
  }
}
