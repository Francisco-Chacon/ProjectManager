// ---------------------------------------------------------------------------
// InverAI — Contracts index
// Re-exports all ports and common types.
// ---------------------------------------------------------------------------

// ---- Common types ----
export type {
  OrgId,
  ProjectId,
  RepoId,
  TaskId,
  RunId,
  CorrelationId,
  EnvironmentId,
  UserId,
  SessionId,
  WorktreeId,
  ISODateTime,
  UnixMillis,
  CostInCents,
  RequestContext,
  PaginationParams,
  PaginatedResult,
  CostRecord,
  FallbackPolicy,
} from "./common.types";

export { DataClassification, SystemRole, AppError } from "./common.types";

export type { Result } from "./common.types";

// ---- Model Provider ----
export type {
  ChatRole,
  ChatMessage,
  ChatOptions,
  ModelTool,
  ToolCall,
  ChatChoice,
  TokenUsage,
  ChatResponse,
  EmbeddingOptions,
  EmbeddingResult,
  TranscriptionOptions,
  TranscriptionResult,
  TranscriptionSegment,
  MultimodalPart,
  MultimodalMessage,
  MultimodalOptions,
  MultimodalResult,
  ModelSelectionCriteria,
} from "./model-provider.port";

export type { ModelProviderPort } from "./model-provider.port";

// ---- Agent Runtime ----
export type {
  AgentStatus,
  AgentTool,
  AgentPermissions,
  AgentSkill,
  AgentStepLog,
  TaskContext,
  FileOperation,
  ToolExecution,
  TaskResult,
  AgentRuntimeConfig,
} from "./agent-runtime.port";

export type { AgentRuntimePort } from "./agent-runtime.port";

// ---- Object Storage ----
export type {
  StoredFile,
  AllowedMimeType,
  UploadOptions,
  SignedUrlOptions,
} from "./object-storage.port";

export type { ObjectStoragePort } from "./object-storage.port";

// ---- Git Hosting ----
export type {
  BranchInfo,
  CommitAuthor,
  CommitInfo,
  PullRequestStatus,
  PullRequestInfo,
  CreatePullRequestOptions,
  IssueStatus,
  IssueInfo,
  CreateIssueOptions,
  CommentInfo,
  CheckConclusion,
  CheckRunInfo,
  ChecksStatus,
  CloneCredentials,
  CloneOptions,
  GitHostingPort,
  GitHubPort,
  GitHostingProvider,
} from "./github.port";

// ---- Secret Manager ----
export type {
  SecretDescriptor,
  SecretRotationResult,
} from "./secret-manager.port";

export type { SecretManagerPort } from "./secret-manager.port";

// ---- Memory (Engram) ----
export type {
  MemoryType,
  ConfidenceLevel,
  MemoryStatus,
  MemoryProvenance,
  Memory,
  MemoryFilter,
  MemorySearchResult,
  MemoryConflict,
} from "./memory.port";

export { MemoryType as MemoryTypeEnum } from "./memory.port";

export type { MemoryPort } from "./memory.port";

// ---- RAG ----
export type {
  DocumentChunk,
  RAGQuery,
  RAGCitation,
  RAGResult,
} from "./rag.port";

export type { RAGPort } from "./rag.port";

// ---- Queue ----
export type {
  JobStatus,
  JobDescriptor,
  JobResult,
  QueueJobOptions,
} from "./queue.port";

export type { QueuePort } from "./queue.port";

// ---- Lock ----
export type {
  LockInfo,
  LockMetadata,
  LockOptions,
} from "./lock.port";

export type { LockPort } from "./lock.port";

// ---- Cache ----
export type {
  CacheEntry,
  CacheSetOptions,
} from "./cache.port";

export type { CachePort } from "./cache.port";

// ---- Audit ----
export type {
  AuditEventType,
  AuditSeverity,
  AuditEvent,
  AuditQuery,
  AuditResult,
} from "./audit.port";

export type { AuditPort } from "./audit.port";

// ---- Skill ----
export type {
  SkillTool,
  SkillPermissions,
  SkillVersion,
  Skill,
  SkillImport,
} from "./skill.port";

export { SkillStatus } from "./skill.port";

export type { SkillPort } from "./skill.port";

// ---- Component Registry ----
export type {
  ComponentType,
  ComponentRecord,
} from "./component-registry.port";

export { ComponentStatus } from "./component-registry.port";

export type { ComponentRegistryPort } from "./component-registry.port";

// ---- Event Stream ----
export type {
  TaskEvent,
  EventStreamSubscription,
} from "./event-stream.port";

export type { EventStreamPort } from "./event-stream.port";

// ---- Sandbox ----
export type {
  SandboxLimits,
  SandboxConfig,
  SandboxStatus,
  SandboxInstance,
  CommandResult,
} from "./sandbox.port";

export type { SandboxPort } from "./sandbox.port";
