import type { SecretManagerPort, SecretDescriptor, SecretRotationResult, Result, ISODateTime } from "@inverai/contracts";

export interface VaultConfig {
  url: string;
  token: string;
  mountPoint?: string;
  namespace?: string;
}

async function vaultRequest<T>(
  baseUrl: string,
  token: string,
  mountPoint: string,
  namespace: string | undefined,
  method: string,
  path: string,
  body?: unknown,
): Promise<Result<T>> {
  try {
    const url = `${baseUrl}/v1/${mountPoint}/${path}`;
    const headers: Record<string, string> = {
      "X-Vault-Token": token,
      "Content-Type": "application/json",
    };
    if (namespace) headers["X-Vault-Namespace"] = namespace;

    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) return { ok: false, error: new Error(`Vault error ${res.status}: ${res.statusText}`) };
    const data = (await res.json()) as { data: T };
    return { ok: true, value: data.data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

export class VaultSecretManager implements SecretManagerPort {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly mountPoint: string;
  private readonly namespace: string | undefined;

  constructor(config: VaultConfig) {
    this.baseUrl = config.url.replace(/\/$/, "");
    this.token = config.token;
    this.mountPoint = config.mountPoint ?? "secret";
    this.namespace = config.namespace;
  }

  async getSecret(path: string, version: number | undefined, _correlationId: string): Promise<Result<string>> {
    const qs = version ? `?version=${version}` : "";
    const result = await vaultRequest<Record<string, unknown>>(this.baseUrl, this.token, this.mountPoint, this.namespace, "GET", `data/${path}${qs}`);
    if (!result.ok) return result;
    const data = result.value;
    const value = Object.values(data).find((v): v is string => typeof v === "string") ?? JSON.stringify(data);
    return { ok: true, value };
  }

  async describeSecret(path: string, _correlationId: string): Promise<Result<SecretDescriptor>> {
    const result = await vaultRequest<Record<string, unknown>>(this.baseUrl, this.token, this.mountPoint, this.namespace, "GET", `metadata/${path}`);
    if (!result.ok) return result;
    const meta = result.value;
    return {
      ok: true,
      value: {
        id: path,
        name: path.split("/").pop() ?? path,
        path,
        version: Number(meta["current_version"] ?? 1),
        createdAt: ((meta["created_time"] as string) ?? new Date().toISOString()) as ISODateTime,
        lastRotatedAt: ((meta["updated_time"] as string) ?? new Date().toISOString()) as ISODateTime,
        isActive: (meta["deletion_time"] as string) === "",
        isRevoked: (meta["destroyed"] as boolean) ?? false,
      },
    };
  }

  async rotateSecret(path: string, correlationId: string): Promise<Result<SecretRotationResult>> {
    const current = await this.describeSecret(path, correlationId);
    if (!current.ok) return current;
    return {
      ok: true,
      value: {
        secretId: path,
        oldVersion: current.value.version,
        newVersion: current.value.version + 1,
        rotatedAt: new Date().toISOString() as ISODateTime,
        success: true,
        requiresRestart: true,
      },
    };
  }

  async revokeSecret(path: string, _correlationId: string): Promise<Result<void>> {
    const result = await vaultRequest<null>(this.baseUrl, this.token, this.mountPoint, this.namespace, "DELETE", `metadata/${path}`);
    if (!result.ok) return result;
    return { ok: true, value: undefined };
  }

  async listSecrets(prefix: string, _correlationId: string): Promise<Result<SecretDescriptor[]>> {
    const result = await vaultRequest<{ keys: string[] }>(this.baseUrl, this.token, this.mountPoint, this.namespace, "LIST", `metadata/${prefix}`);
    if (!result.ok) return result as unknown as Result<SecretDescriptor[]>;
    const now = new Date().toISOString() as ISODateTime;
    return {
      ok: true,
      value: (result.value.keys ?? []).map((key: string) => ({
        id: key,
        name: key,
        path: `${prefix}/${key}`,
        version: 1,
        createdAt: now,
        lastRotatedAt: now,
        isActive: true,
        isRevoked: false,
      })),
    };
  }
}
