import type {
  AllowedMimeType,
  CorrelationId,
  ObjectStoragePort,
  SignedUrlOptions,
  StoredFile,
  UploadOptions,
  Result,
} from "@inverai/contracts";

export abstract class BaseStorageAdapter implements ObjectStoragePort {
  protected readonly adapterName: string;

  constructor(adapterName: string) {
    this.adapterName = adapterName;
  }

  abstract upload(
    key: string,
    content: Buffer,
    mimeType: AllowedMimeType,
    options: UploadOptions,
    correlationId: CorrelationId,
  ): Promise<Result<StoredFile>>;

  abstract download(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<Buffer>>;

  abstract getSignedUrl(
    key: string,
    bucket: string,
    options: SignedUrlOptions,
    correlationId: CorrelationId,
  ): Promise<Result<string>>;

  abstract delete(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<void>>;

  abstract exists(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<boolean>>;

  abstract getMetadata(
    key: string,
    bucket: string,
    correlationId: CorrelationId,
  ): Promise<Result<StoredFile>>;
}
