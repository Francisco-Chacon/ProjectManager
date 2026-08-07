export const AI_DEFAULTS = {
  chat: process.env["AI_CHAT_MODEL"] ?? "openai/gpt-4o",
  chatMaxTokens: Number(process.env["AI_CHAT_MAX_TOKENS"] ?? 4096),
  chatTemperature: Number(process.env["AI_CHAT_TEMPERATURE"] ?? 0.7),

  embedding: process.env["AI_EMBEDDING_MODEL"] ?? "openai/text-embedding-3-small",

  transcription: process.env["AI_TRANSCRIPTION_MODEL"] ?? "openai/whisper-1",

  requirementGeneration: {
    model: process.env["AI_REQUIREMENT_MODEL"] ?? "openai/gpt-4o",
    maxTokens: Number(process.env["AI_REQUIREMENT_MAX_TOKENS"] ?? 1024),
    temperature: Number(process.env["AI_REQUIREMENT_TEMPERATURE"] ?? 0.3),
  },

  // Costos estimados en centavos de USD por 1K tokens
  modelCostCents: new Map<string, number>(
    Object.entries({
      "openai/gpt-4o": 1.0,
      "openai/gpt-4o-mini": 0.05,
      "openai/o3-mini": 0.1,
      "anthropic/claude-3.5-sonnet": 1.5,
      "google/gemini-2.0-flash": 0.05,
      "deepseek/deepseek-chat": 0.05,
      "qwen/qwen-2.5-72b-instruct": 0.1,
      ...(process.env["AI_MODEL_COSTS"] ? JSON.parse(process.env["AI_MODEL_COSTS"]) : {}),
    }),
  ),
} as const;

export function getModelCostCents(model: string): number {
  return AI_DEFAULTS.modelCostCents.get(model) ?? 1.0;
}
