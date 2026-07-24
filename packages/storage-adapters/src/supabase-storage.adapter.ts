import type {
  AllowedMimeType,
  CorrelationId,
  SignedUrlOptions,
  StoredFile,
  UploadOptions,
  Result,
} from "@inverai/contracts";
import { BaseStorageAdapter } from "./base-storage.adapter";

export class SupabaseStorageAdapter extends BaseStorageAdapter {
  constructor() {
    super("supabase-storage");
  }

  async upload(
    _key: string,
    _content: Buffer,
    _mimeType: AllowedMimeType,
    _options: UploadOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<StoredFile>> {
    throw new Error("Not implemented");
  }

  async download(
    _key: string,
    _bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<Buffer>> {
    throw new Error("Not implemented");
  }

  async getSignedUrl(
    _key: string,
    _bucket: string,
    _options: SignedUrlOptions,
    _correlationId: CorrelationId,
  ): Promise<Result<string>> {
    throw new Error("Not implemented");
  }

  async delete(
    _key: string,
    _bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<void>> {
    throw new Error("Not implemented");
  }

  async exists(
    _key: string,
    _bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<boolean>> {
    throw new Error("Not implemented");
  }

  async getMetadata(
    _key: string,
    _bucket: string,
    _correlationId: CorrelationId,
  ): Promise<Result<StoredFile>> {
    throw new Error("Not implemented");
  }
}
