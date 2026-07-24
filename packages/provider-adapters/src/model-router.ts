import type {
  ModelProviderPort,
  ModelSelectionCriteria,
  Result,
} from "@inverai/contracts";
import { DataClassification } from "@inverai/contracts";
import { ok, errMessage } from "./utils";

interface ProviderEntry {
  readonly name: string;
  readonly adapter: ModelProviderPort;
}

interface ModelInfo {
  readonly model: string;
  readonly provider: string;
  readonly operation: string;
  readonly estimatedLatencyMs: number;
  readonly inputPricePerMill: number;
  readonly outputPricePerMill: number;
  readonly dataClassification: DataClassification;
}

const MODEL_CATALOG: readonly ModelInfo[] = [
  {
    model: "gpt-4o",
    provider: "openai",
    operation: "chat",
    estimatedLatencyMs: 2000,
    inputPricePerMill: 2.5,
    outputPricePerMill: 10.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "gpt-4o",
    provider: "openai",
    operation: "multimodal",
    estimatedLatencyMs: 3000,
    inputPricePerMill: 2.5,
    outputPricePerMill: 10.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "gpt-4o-mini",
    provider: "openai",
    operation: "chat",
    estimatedLatencyMs: 1000,
    inputPricePerMill: 0.15,
    outputPricePerMill: 0.6,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "gpt-4o-mini",
    provider: "openai",
    operation: "multimodal",
    estimatedLatencyMs: 1500,
    inputPricePerMill: 0.15,
    outputPricePerMill: 0.6,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "gpt-3.5-turbo",
    provider: "openai",
    operation: "chat",
    estimatedLatencyMs: 1500,
    inputPricePerMill: 0.5,
    outputPricePerMill: 1.5,
    dataClassification: DataClassification.Public,
  },
  {
    model: "whisper-1",
    provider: "openai",
    operation: "transcription",
    estimatedLatencyMs: 5000,
    inputPricePerMill: 0.006,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "text-embedding-3-small",
    provider: "openai",
    operation: "embedding",
    estimatedLatencyMs: 500,
    inputPricePerMill: 0.02,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "text-embedding-3-large",
    provider: "openai",
    operation: "embedding",
    estimatedLatencyMs: 1000,
    inputPricePerMill: 0.13,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "openai/gpt-4o",
    provider: "openrouter",
    operation: "chat",
    estimatedLatencyMs: 2500,
    inputPricePerMill: 2.5,
    outputPricePerMill: 10.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "openai/gpt-4o",
    provider: "openrouter",
    operation: "multimodal",
    estimatedLatencyMs: 3500,
    inputPricePerMill: 2.5,
    outputPricePerMill: 10.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "openai/gpt-4o-mini",
    provider: "openrouter",
    operation: "chat",
    estimatedLatencyMs: 1500,
    inputPricePerMill: 0.15,
    outputPricePerMill: 0.6,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "openai/gpt-4o-mini",
    provider: "openrouter",
    operation: "multimodal",
    estimatedLatencyMs: 2000,
    inputPricePerMill: 0.15,
    outputPricePerMill: 0.6,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "openai/whisper-1",
    provider: "openrouter",
    operation: "transcription",
    estimatedLatencyMs: 5500,
    inputPricePerMill: 0.006,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "anthropic/claude-3.5-sonnet",
    provider: "openrouter",
    operation: "chat",
    estimatedLatencyMs: 3000,
    inputPricePerMill: 3.0,
    outputPricePerMill: 15.0,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "google/gemini-2.0-flash",
    provider: "openrouter",
    operation: "chat",
    estimatedLatencyMs: 1000,
    inputPricePerMill: 0.1,
    outputPricePerMill: 0.4,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "deepseek/deepseek-chat",
    provider: "openrouter",
    operation: "chat",
    estimatedLatencyMs: 3000,
    inputPricePerMill: 0.27,
    outputPricePerMill: 1.1,
    dataClassification: DataClassification.Internal,
  },
  {
    model: "llama3.2",
    provider: "local",
    operation: "chat",
    estimatedLatencyMs: 5000,
    inputPricePerMill: 0.0,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Restricted,
  },
  {
    model: "llama3.2-vision",
    provider: "local",
    operation: "multimodal",
    estimatedLatencyMs: 8000,
    inputPricePerMill: 0.0,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Restricted,
  },
  {
    model: "nomic-embed-text",
    provider: "local",
    operation: "embedding",
    estimatedLatencyMs: 300,
    inputPricePerMill: 0.0,
    outputPricePerMill: 0.0,
    dataClassification: DataClassification.Restricted,
  },
];

function isDataClassificationAllowed(
  modelClassification: DataClassification,
  maxAllowed: DataClassification,
): boolean {
  const levels: DataClassification[] = [
    DataClassification.Public,
    DataClassification.Internal,
    DataClassification.Confidential,
    DataClassification.Restricted,
  ];
  const modelLevel = levels.indexOf(modelClassification);
  const maxLevel = levels.indexOf(maxAllowed);
  return modelLevel <= maxLevel;
}

export class ModelRouter {
  private readonly providers: Map<string, ModelProviderPort>;

  constructor(providers: Map<string, ModelProviderPort>) {
    this.providers = providers;
  }

  addProvider(name: string, adapter: ModelProviderPort): void {
    this.providers.set(name, adapter);
  }

  removeProvider(name: string): boolean {
    return this.providers.delete(name);
  }

  getProvider(name: string): ModelProviderPort | undefined {
    return this.providers.get(name);
  }

  getAllProviders(): ReadonlyArray<ProviderEntry> {
    return [...this.providers.entries()].map(([name, adapter]) => ({
      name,
      adapter,
    }));
  }

  selectModel(
    criteria: ModelSelectionCriteria,
  ): Result<{ readonly model: string; readonly provider: string }> {
    if (criteria.maxDataClassification === DataClassification.Restricted) {
      const localProvider = this.providers.get("local");
      if (!localProvider) {
        return errMessage(
          "Restricted data requires a local model provider, but none is configured",
        );
      }
      const localModels = MODEL_CATALOG.filter(
        (m) =>
          m.provider === "local" &&
          m.operation === criteria.operation,
      );
      const model = criteria.preferredModel ?? localModels[0]?.model;
      if (!model) {
        return errMessage(
          `No local model available for operation "${criteria.operation}" with Restricted data`,
        );
      }
      return ok({ model, provider: "local" });
    }

    const candidateModels = MODEL_CATALOG.filter((m) => {
      if (m.operation !== criteria.operation) return false;
      if (!this.providers.has(m.provider)) return false;
      if (!isDataClassificationAllowed(m.dataClassification, criteria.maxDataClassification))
        return false;
      return true;
    });

    if (candidateModels.length === 0) {
      return errMessage(
        `No model available for operation "${criteria.operation}" with the given constraints`,
      );
    }

    let candidates = candidateModels;

    if (criteria.preferredModel && criteria.preferredProvider) {
      const exactMatch = candidates.find(
        (m) =>
          m.model === criteria.preferredModel &&
          m.provider === criteria.preferredProvider,
      );
      if (exactMatch) {
        return ok({
          model: exactMatch.model,
          provider: exactMatch.provider,
        });
      }
    }

    if (criteria.preferredModel) {
      const modelMatch = candidates.find(
        (m) => m.model === criteria.preferredModel,
      );
      if (modelMatch) {
        return ok({
          model: modelMatch.model,
          provider: modelMatch.provider,
        });
      }
    }

    if (criteria.preferredProvider) {
      candidates = candidates.filter(
        (m) => m.provider === criteria.preferredProvider,
      );
      if (candidates.length === 0) {
        return errMessage(
          `Preferred provider "${criteria.preferredProvider}" is not available for operation "${criteria.operation}"`,
        );
      }
    }

    if (criteria.maxLatencyMs !== undefined) {
      candidates = candidates.filter(
        (m) => m.estimatedLatencyMs <= (criteria.maxLatencyMs as number),
      );
      if (candidates.length === 0) {
        return errMessage(
          `No model meets the latency requirement of ${criteria.maxLatencyMs}ms for operation "${criteria.operation}"`,
        );
      }
    }

    if (criteria.maxBudgetInCents !== undefined) {
      candidates = candidates.filter((m) => {
        const estimatedCostInCents =
          (m.inputPricePerMill * 100 + m.outputPricePerMill * 100);
        return estimatedCostInCents <= (criteria.maxBudgetInCents as number);
      });
      if (candidates.length === 0) {
        return errMessage(
          `No model meets the budget requirement of ${criteria.maxBudgetInCents} cents for operation "${criteria.operation}"`,
        );
      }
    }

    const cheapest = candidates.reduce((best, next) => {
      const bestCost = best.inputPricePerMill + best.outputPricePerMill;
      const nextCost = next.inputPricePerMill + next.outputPricePerMill;
      if (nextCost < bestCost) return next;
      if (nextCost === bestCost && next.estimatedLatencyMs < best.estimatedLatencyMs)
        return next;
      return best;
    });

    return ok({
      model: cheapest.model,
      provider: cheapest.provider,
    });
  }

  getFallbackChain(
    criteria: ModelSelectionCriteria,
  ): ReadonlyArray<{
    readonly model: string;
    readonly provider: string;
    readonly adapter: ModelProviderPort;
  }> {
    if (criteria.maxDataClassification === DataClassification.Restricted) {
      const localProvider = this.providers.get("local");
      if (!localProvider) return [];
      const localModels = MODEL_CATALOG.filter(
        (m) =>
          m.provider === "local" &&
          m.operation === criteria.operation,
      );
      if (localModels.length === 0) return [];
      const model = criteria.preferredModel ?? localModels[0]!.model;
      return [{ model, provider: "local", adapter: localProvider }];
    }

    const candidateModels = MODEL_CATALOG.filter((m) => {
      if (m.operation !== criteria.operation) return false;
      if (!this.providers.has(m.provider)) return false;
      if (!isDataClassificationAllowed(m.dataClassification, criteria.maxDataClassification))
        return false;
      return true;
    });

    const sorted = [...candidateModels];

    if (criteria.preferredProvider) {
      const preferredIdx = sorted.findIndex(
        (m) => m.provider === criteria.preferredProvider,
      );
      if (preferredIdx > 0) {
        const [preferred] = sorted.splice(preferredIdx, 1);
        sorted.unshift(preferred!);
      }
    }

    if (criteria.fallbackPolicy.fallbackToCheaperModel) {
      sorted.sort((a, b) => {
        const aCost = a.inputPricePerMill + a.outputPricePerMill;
        const bCost = b.inputPricePerMill + b.outputPricePerMill;
        return aCost - bCost;
      });
    }

    const maxEntries = 1 + criteria.fallbackPolicy.maxRetries;
    const chain = sorted.slice(0, maxEntries);

    return chain
      .map((m) => {
        const adapter = this.providers.get(m.provider);
        if (!adapter) return null;
        return { model: m.model, provider: m.provider, adapter };
      })
      .filter(
        (
          entry,
        ): entry is {
          readonly model: string;
          readonly provider: string;
          readonly adapter: ModelProviderPort;
        } => entry !== null,
      );
  }
}
