// ---------------------------------------------------------------------------
// InverAI — Runtime Registry
// Central registry of all available agent runtimes with full metadata.
// Each entry must include: name, origin, license, version/hash, maintainer,
// review date, vulnerabilities, update mechanism, rollback strategy.
// ---------------------------------------------------------------------------

import type { AgentRuntimePort } from "@inverai/contracts";

export interface RuntimeRegistryEntry {
  /** Human-readable name */
  readonly name: string;
  /** Source repository URL */
  readonly repository: string;
  /** SPDX license identifier */
  readonly license: string;
  /** Version tag or commit hash */
  readonly version: string;
  /** SHA256 hash for integrity verification */
  readonly hash: string;
  /** Date of last security and license review (ISO 8601) */
  readonly reviewDate: string;
  /** Maintainer or organization */
  readonly maintainer: string;
  /** Registration status */
  readonly status: "pending" | "approved" | "rejected" | "disabled" | "retired";
  /** Known vulnerabilities at review time */
  readonly vulnerabilities: string;
  /** How the component is updated */
  readonly updateMechanism: string;
  /** How to roll back a bad update */
  readonly rollbackStrategy: string;
  /** Whether this is the primary runtime for the pilot */
  readonly isPrimary: boolean;
  /** Adapter factory — returns the corresponding AgentRuntimePort instance */
  readonly factory?: () => AgentRuntimePort;
}

/**
 * Registry of all agent runtimes known to the platform.
 *
 * Adding a runtime requires:
 * 1. An adapter implementing AgentRuntimePort
 * 2. Full metadata: repo, license, version, hash, review date, etc.
 * 3. Security scan results
 * 4. ADR approval
 */
export const RUNTIME_REGISTRY: Record<string, RuntimeRegistryEntry> = {
  opencode: {
    name: "OpenCode",
    repository: "https://github.com/anomalyco/opencode",
    license: "MIT",
    version: "v0.8.0",
    hash: "sha256:placeholder-hash-opencode-v0.8.0",
    reviewDate: "2026-07-21",
    maintainer: "AnomalyCo",
    status: "approved",
    vulnerabilities: "none_critical",
    updateMechanism: "manual_git_tag",
    rollbackStrategy: "revert_to_previous_tag",
    isPrimary: true,
  },

  hermes: {
    name: "Hermes Agent",
    repository: "https://github.com/inverai/hermes-agent",
    license: "Apache-2.0",
    version: "v0.1.0",
    hash: "sha256:placeholder-hash-hermes-v0.1.0",
    reviewDate: "2026-07-21",
    maintainer: "InverAI",
    status: "pending",
    vulnerabilities: "pending_review",
    updateMechanism: "manual_git_tag_or_docker_image",
    rollbackStrategy: "revert_to_previous_tag_or_image",
    isPrimary: false,
  },

  pi: {
    name: "Pi Coding Agent",
    repository: "https://github.com/inverai/pi-coding-agent",
    license: "Apache-2.0",
    version: "v0.1.0",
    hash: "sha256:placeholder-hash-pi-v0.1.0",
    reviewDate: "2026-07-21",
    maintainer: "InverAI",
    status: "pending",
    vulnerabilities: "pending_review",
    updateMechanism: "manual_git_tag_or_docker_image",
    rollbackStrategy: "revert_to_previous_tag_or_image",
    isPrimary: false,
  },
};

/**
 * Resolves a runtime name to its registry entry, if registered.
 */
export function getRuntimeEntry(
  name: string,
): RuntimeRegistryEntry | undefined {
  return RUNTIME_REGISTRY[name];
}

/**
 * Lists all approved runtimes.
 */
export function listApprovedRuntimes(): RuntimeRegistryEntry[] {
  return Object.values(RUNTIME_REGISTRY).filter(
    (e) => e.status === "approved",
  );
}

/**
 * Lists all pending/review runtimes that have a factory available.
 */
export function listAvailableRuntimes(): RuntimeRegistryEntry[] {
  return Object.values(RUNTIME_REGISTRY).filter((e) => e.factory !== undefined);
}
