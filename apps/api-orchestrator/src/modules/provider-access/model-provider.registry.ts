import { Injectable } from "@nestjs/common";
import {
  OpenRouterAdapter,
  OpenAIDirectAdapter,
  LocalModelAdapter,
  type BaseProviderAdapter,
} from "@inverai/provider-adapters";

export type ModelProviderAdapter = BaseProviderAdapter;

interface AdapterFactory {
  makeAdapter(options: { apiKey?: string; baseUrl?: string }): ModelProviderAdapter;
}

const REGISTRY: Record<string, AdapterFactory> = {
  openrouter: {
    makeAdapter: ({ apiKey, baseUrl }) => new OpenRouterAdapter({ apiKey, baseUrl }),
  },
  openai: {
    makeAdapter: ({ apiKey, baseUrl }) => new OpenAIDirectAdapter({ apiKey, baseUrl }),
  },
  ollama: {
    makeAdapter: ({ apiKey, baseUrl }) => new OpenAIDirectAdapter({ apiKey, baseUrl }),
  },
  local: {
    makeAdapter: ({ baseUrl }) => new LocalModelAdapter({ baseUrl }),
  },
};

/**
 * Registry de adapters de proveedores de IA.
 *
 * Cada proveedor se resuelve por su nombre normalizado (openrouter, openai,
 * local, ...). Centraliza la creación de adapters para que la lógica de negocio
 * no dependa de clases concretas ni de `if/else` hardcodeados por proveedor.
 *
 * Para agregar un proveedor nuevo:
 *   1. Implementar un adaptador que cumpla ModelProviderPort.
 *   2. Registrar su factory en `REGISTRY`.
 *   3. (Opcional) agregar un preset de baseUrl en provider-presets.
 */
@Injectable()
export class ModelProviderRegistry {
  resolve(providerName: string): AdapterFactory | null {
    const normalized = providerName.trim().toLowerCase();
    return REGISTRY[normalized] ?? null;
  }

  isSupported(providerName: string): boolean {
    return this.resolve(providerName) !== null;
  }
}
