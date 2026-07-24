import type { AgentRuntimePort } from "@inverai/contracts";
import {
  OpenCodeAdapter,
  HermesAdapter,
  PiAdapter,
  getRuntimeEntry,
} from "@inverai/agent-runtime-adapters";

export function createRuntimeAdapter(
  runtimeName: string,
): AgentRuntimePort | null {
  const entry = getRuntimeEntry(runtimeName);
  if (!entry) return null;
  if (entry.status !== "approved" && entry.status !== "pending") return null;

  switch (runtimeName) {
    case "opencode":
      return new OpenCodeAdapter();
    case "hermes":
      return new HermesAdapter();
    case "pi":
      return new PiAdapter();
    default:
      return null;
  }
}

export { getRuntimeEntry };
