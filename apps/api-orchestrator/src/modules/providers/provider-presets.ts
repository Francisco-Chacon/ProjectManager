export interface ProviderPreset {
  readonly name: string;
  readonly label: string;
  readonly baseUrl: string;
}

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  { name: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { name: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { name: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1" },
  { name: "anthropic", label: "Anthropic Claude", baseUrl: "https://api.anthropic.com/v1" },
  { name: "google", label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
  { name: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1" },
  { name: "together", label: "Together AI", baseUrl: "https://api.together.xyz/v1" },
  { name: "nvidia", label: "NVIDIA NIM", baseUrl: "https://integrate.api.nvidia.com/v1" },
  { name: "ollama", label: "Ollama", baseUrl: "https://ollama.com/v1" },
];

export function getProviderPreset(name: string): ProviderPreset | undefined {
  const normalized = name.trim().toLowerCase();
  return PROVIDER_PRESETS.find((p) => p.name === normalized);
}
