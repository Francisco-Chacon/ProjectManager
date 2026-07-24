import type {
  CorrelationId,
  SecretDescriptor,
  SecretManagerPort,
  SecretRotationResult,
  Result,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";

export interface EnvSecretManagerOptions {
  pathToEnvMap?: Record<string, string>;
}

const SECRET_PREFIX = "INVERAI_SECRET_";

export class EnvSecretManager implements SecretManagerPort {
  private readonly pathToEnvMap: Map<string, string>;
  private readonly secrets: Map<string, { value: string; version: number; active: boolean }>;

  constructor(options?: EnvSecretManagerOptions) {
    this.secrets = new Map();
    this.pathToEnvMap = new Map(Object.entries(options?.pathToEnvMap ?? {}));
    this.loadFromEnv();
  }

  private loadFromEnv(): void {
    for (const [key, value] of Object.entries(process.env)) {
      if (key.startsWith(SECRET_PREFIX) && value) {
        const path = key.slice(SECRET_PREFIX.length).replace(/_/g, "/").toLowerCase();
        this.secrets.set(path, { value, version: 1, active: true });
      }
    }
  }

  private toEnvName(path: string): string {
    const mapped = this.pathToEnvMap.get(path);
    if (mapped) return mapped;
    return `${SECRET_PREFIX}${path.toUpperCase().replace(/\//g, "_")}`;
  }

  private getOrLoadSecret(path: string): string | undefined {
    const cached = this.secrets.get(path);
    if (cached?.active) return cached.value;
    return process.env[this.toEnvName(path)] ?? undefined;
  }

  private notFound(path: string): AppError {
    return new AppError("SECRET_NOT_FOUND", `Secret not found at path: ${path}`);
  }

  async getSecret(
    path: string,
    _version: number | undefined,
    _correlationId: CorrelationId,
  ): Promise<Result<string>> {
    const value = this.getOrLoadSecret(path);
    if (value === undefined) {
      return { ok: false, error: this.notFound(path) };
    }
    return { ok: true, value };
  }

  async describeSecret(
    path: string,
    _correlationId: CorrelationId,
  ): Promise<Result<SecretDescriptor>> {
    const value = process.env[this.toEnvName(path)];
    if (value === undefined) {
      return { ok: false, error: this.notFound(path) };
    }
    return {
      ok: true,
      value: {
        id: path,
        name: path.split("/").pop() ?? path,
        path,
        version: 1,
        createdAt: new Date(0).toISOString() as unknown as SecretDescriptor["createdAt"],
        lastRotatedAt: new Date(0).toISOString() as unknown as SecretDescriptor["lastRotatedAt"],
        isActive: true,
        isRevoked: false,
      },
    };
  }

  async rotateSecret(
    path: string,
    _correlationId: CorrelationId,
  ): Promise<Result<SecretRotationResult>> {
    const current = this.secrets.get(path);
    const oldVersion = current?.version ?? 0;
    const newVersion = oldVersion + 1;
    this.secrets.set(path, { value: "", version: newVersion, active: false });
    return {
      ok: true,
      value: {
        secretId: path,
        oldVersion,
        newVersion,
        rotatedAt: new Date().toISOString() as unknown as SecretRotationResult["rotatedAt"],
        success: true,
        requiresRestart: true,
        affectedServices: ["application"],
      },
    };
  }

  async revokeSecret(
    path: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    this.secrets.delete(path);
    return { ok: true, value: undefined };
  }

  async listSecrets(
    prefix: string,
    _correlationId: CorrelationId,
  ): Promise<Result<SecretDescriptor[]>> {
    const descriptors: SecretDescriptor[] = [];
    const seen = new Set<string>();

    for (const key of Object.keys(process.env)) {
      if (key.startsWith(SECRET_PREFIX)) {
        const path = key.slice(SECRET_PREFIX.length).replace(/_/g, "/").toLowerCase();
        if (path.startsWith(prefix) && !seen.has(path)) {
          seen.add(path);
          descriptors.push({
            id: path,
            name: path.split("/").pop() ?? path,
            path,
            version: 1,
            createdAt: new Date(0).toISOString() as unknown as SecretDescriptor["createdAt"],
            lastRotatedAt: new Date(0).toISOString() as unknown as SecretDescriptor["lastRotatedAt"],
            isActive: true,
            isRevoked: false,
          });
        }
      }
    }

    return { ok: true, value: descriptors };
  }
}
