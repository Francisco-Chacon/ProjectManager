import * as Minio from "minio";
import type {
  ObjectStoragePort,
  AllowedMimeType,
  CorrelationId,
  ISODateTime,
  Result,
  SignedUrlOptions,
  StoredFile,
  UploadOptions,
} from "@inverai/contracts";
import { AppError } from "@inverai/contracts";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";

export interface MinioAdapterOptions {
  endpoint: string;
  port: number;
  accessKey: string;
  secretKey: string;
  useSSL: boolean;
  defaultBucket: string;
  region?: string;
}

export class MinioAdapter implements ObjectStoragePort {
  private readonly client: Minio.Client;
  private readonly defaultBucket: string;

  constructor(options?: Partial<MinioAdapterOptions>) {
    const cfg: MinioAdapterOptions = {
      endpoint: options?.endpoint ?? process.env.MINIO_ENDPOINT ?? "localhost",
      port: options?.port ?? Number(process.env.MINIO_PORT ?? 9000),
      accessKey: options?.accessKey ?? process.env.MINIO_ACCESS_KEY ?? "minioadmin",
      secretKey: options?.secretKey ?? process.env.MINIO_SECRET_KEY ?? "minioadmin",
      useSSL: options?.useSSL ?? process.env.MINIO_USE_SSL === "true",
      defaultBucket: options?.defaultBucket ?? process.env.MINIO_DEFAULT_BUCKET ?? "inverai",
      region: options?.region ?? process.env.MINIO_REGION ?? "us-east-1",
    };

    this.client = new Minio.Client({
      endPoint: cfg.endpoint,
      port: cfg.port,
      accessKey: cfg.accessKey,
      secretKey: cfg.secretKey,
      useSSL: cfg.useSSL,
      region: cfg.region,
    });

    this.defaultBucket = cfg.defaultBucket;
  }

  async upload(
    key: string,
    content: Buffer,
    mimeType: AllowedMimeType,
    options: UploadOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<StoredFile, AppError>> {
    try {
      const bucket = options.bucket ?? this.defaultBucket;
      await this.ensureBucket(bucket);

      const sha256Hash = createHash("sha256").update(content).digest("hex");
      const now = new Date().toISOString() as ISODateTime;

      const meta: Record<string, string> = {
        ...options.metadata,
        sha256Hash,
        dataClassification: options.dataClassification,
        organizationId: options.organizationId,
        projectId: options.projectId,
      };
      if (options.repositoryId) meta.repositoryId = options.repositoryId;
      if (options.retentionDays) meta.retentionDays = String(options.retentionDays);

      await this.client.putObject(bucket, key, content, content.length, {
        "Content-Type": mimeType,
        ...meta,
      });

      return {
        ok: true,
        value: {
          key,
          bucket,
          size: content.length,
          mimeType,
          sha256Hash,
          dataClassification: options.dataClassification,
          createdAt: now,
          updatedAt: now,
          metadata: meta,
          isPublic: false,
        },
      };
    } catch (error) {
      return {
        ok: false,
        error: this.toError("UPLOAD_FAILED", `Failed to upload ${key}`, error),
      };
    }
  }

  async download(
    key: string,
    bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<Buffer>> {
    try {
      const b = bucket ?? this.defaultBucket;
      const stream = await this.client.getObject(b, key);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
      }
      return { ok: true, value: Buffer.concat(chunks) };
    } catch (error) {
      return {
        ok: false,
        error: this.toError("DOWNLOAD_FAILED", `Failed to download ${key}`, error),
      };
    }
  }

  async getSignedUrl(
    key: string,
    bucket: string,
    options: SignedUrlOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<string>> {
    try {
      const b = bucket ?? this.defaultBucket;
      const method = options.method === "PUT" ? "putObject" : "getObject";
      const url = await this.client.presignedUrl(method, b, key, options.expiresInSeconds);
      return { ok: true, value: url };
    } catch (error) {
      return {
        ok: false,
        error: this.toError("SIGNED_URL_FAILED", `Failed to generate signed URL for ${key}`, error),
      };
    }
  }

  async delete(
    key: string,
    bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    try {
      const b = bucket ?? this.defaultBucket;
      await this.client.removeObject(b, key);
      return { ok: true, value: undefined };
    } catch (error) {
      return {
        ok: false,
        error: this.toError("DELETE_FAILED", `Failed to delete ${key}`, error),
      };
    }
  }

  async exists(
    key: string,
    bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<boolean>> {
    try {
      const b = bucket ?? this.defaultBucket;
      await this.client.statObject(b, key);
      return { ok: true, value: true };
    } catch (error) {
      const err = error as { code?: string };
      if (err.code === "NotFound") {
        return { ok: true, value: false };
      }
      return {
        ok: false,
        error: this.toError("EXISTS_CHECK_FAILED", `Failed to check existence of ${key}`, error),
      };
    }
  }

  async getMetadata(
    key: string,
    bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<StoredFile>> {
    try {
      const b = bucket ?? this.defaultBucket;
      const stat = await this.client.statObject(b, key);
      const meta = stat.metaData as Record<string, string> | undefined;
      return {
        ok: true,
        value: {
          key,
          bucket: b,
          size: stat.size,
          mimeType: stat.metaData?.["content-type"] ?? "application/octet-stream",
          sha256Hash: meta?.sha256Hash ?? "",
          dataClassification: (meta?.dataClassification as StoredFile["dataClassification"]) ?? "internal",
          createdAt: (meta?.createdAt ?? stat.lastModified?.toISOString() ?? new Date().toISOString()) as ISODateTime,
          updatedAt: (stat.lastModified?.toISOString() ?? new Date().toISOString()) as ISODateTime,
          metadata: meta,
          isPublic: stat.metaData?.["x-amz-acl"] === "public-read",
        },
      };
    } catch (error) {
      return {
        ok: false,
        error: this.toError("METADATA_FAILED", `Failed to get metadata for ${key}`, error),
      };
    }
  }

  private async ensureBucket(bucket: string): Promise<void> {
    const exists = await this.client.bucketExists(bucket);
    if (!exists) {
      await this.client.makeBucket(bucket);
    }
  }

  private toError(code: string, message: string, error: unknown): AppError {
    return new AppError(code, message, error instanceof Error ? error.message : String(error));
  }
}
