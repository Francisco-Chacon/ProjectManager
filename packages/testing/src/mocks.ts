import type {
  ModelProviderPort,
  AgentRuntimePort,
  ObjectStoragePort,
  GitHostingPort,
  GitHubPort,
  MemoryPort,
  RAGPort,
  QueuePort,
  LockPort,
  CachePort,
  AuditPort,
  SecretManagerPort,
  SandboxPort,
} from "@inverai/contracts";

export function createMockModelProviderPort(): ModelProviderPort {
  return {
    chat: async () => { throw new Error("Mock not implemented"); },
    generateEmbedding: async () => { throw new Error("Mock not implemented"); },
    transcribeAudio: async () => { throw new Error("Mock not implemented"); },
    processMultimodal: async () => { throw new Error("Mock not implemented"); },
    selectModel: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockAgentRuntimePort(): AgentRuntimePort {
  return {
    executeTask: async () => { throw new Error("Mock not implemented"); },
    getStatus: async () => { throw new Error("Mock not implemented"); },
    getUsage: async () => { throw new Error("Mock not implemented"); },
    cancelTask: async () => { throw new Error("Mock not implemented"); },
    registerRuntime: async () => { throw new Error("Mock not implemented"); },
    verifyRuntime: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockObjectStoragePort(): ObjectStoragePort {
  return {
    upload: async () => { throw new Error("Mock not implemented"); },
    download: async () => { throw new Error("Mock not implemented"); },
    getSignedUrl: async () => { throw new Error("Mock not implemented"); },
    delete: async () => { throw new Error("Mock not implemented"); },
    exists: async () => { throw new Error("Mock not implemented"); },
    getMetadata: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockGitHostingPort(): GitHostingPort {
  return {
    createBranch: async () => { throw new Error("Mock not implemented"); },
    createCommit: async () => { throw new Error("Mock not implemented"); },
    createPullRequest: async () => { throw new Error("Mock not implemented"); },
    getPullRequest: async () => { throw new Error("Mock not implemented"); },
    createIssue: async () => { throw new Error("Mock not implemented"); },
    getIssue: async () => { throw new Error("Mock not implemented"); },
    searchIssues: async () => { throw new Error("Mock not implemented"); },
    createComment: async () => { throw new Error("Mock not implemented"); },
    getChecksStatus: async () => { throw new Error("Mock not implemented"); },
    cloneRepository: async () => { throw new Error("Mock not implemented"); },
    listBranches: async () => { throw new Error("Mock not implemented"); },
    getBranchSha: async () => { throw new Error("Mock not implemented"); },
  };
}

/** @deprecated Use createMockGitHostingPort */
export const createMockGitHubPort = createMockGitHostingPort;

export function createMockMemoryPort(): MemoryPort {
  return {
    capture: async () => { throw new Error("Mock not implemented"); },
    classify: async () => { throw new Error("Mock not implemented"); },
    normalize: async () => { throw new Error("Mock not implemented"); },
    consolidate: async () => { throw new Error("Mock not implemented"); },
    retrieve: async () => { throw new Error("Mock not implemented"); },
    version: async () => { throw new Error("Mock not implemented"); },
    detectConflicts: async () => { throw new Error("Mock not implemented"); },
    approve: async () => { throw new Error("Mock not implemented"); },
    archive: async () => { throw new Error("Mock not implemented"); },
    expire: async () => { throw new Error("Mock not implemented"); },
    exportMemories: async () => { throw new Error("Mock not implemented"); },
    delete: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockRAGPort(): RAGPort {
  return {
    ingestDocument: async () => { throw new Error("Mock not implemented"); },
    query: async () => { throw new Error("Mock not implemented"); },
    getChunks: async () => { throw new Error("Mock not implemented"); },
    invalidateIndex: async () => { throw new Error("Mock not implemented"); },
    rebuildIndex: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockQueuePort(): QueuePort {
  return {
    addJob: async () => { throw new Error("Mock not implemented"); },
    getJobStatus: async () => { throw new Error("Mock not implemented"); },
    getJobResult: async () => { throw new Error("Mock not implemented"); },
    cancelJob: async () => { throw new Error("Mock not implemented"); },
    pauseQueue: async () => { throw new Error("Mock not implemented"); },
    resumeQueue: async () => { throw new Error("Mock not implemented"); },
    getQueueMetrics: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockLockPort(): LockPort {
  return {
    acquire: async () => { throw new Error("Mock not implemented"); },
    release: async () => { throw new Error("Mock not implemented"); },
    isLocked: async () => { throw new Error("Mock not implemented"); },
    extend: async () => { throw new Error("Mock not implemented"); },
    getLockInfo: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockCachePort(): CachePort {
  return {
    get: async () => { throw new Error("Mock not implemented"); },
    set: async () => { throw new Error("Mock not implemented"); },
    delete: async () => { throw new Error("Mock not implemented"); },
    exists: async () => { throw new Error("Mock not implemented"); },
    ttl: async () => { throw new Error("Mock not implemented"); },
    deleteByPattern: async () => { throw new Error("Mock not implemented"); },
    mget: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockAuditPort(): AuditPort {
  return {
    log: async () => { throw new Error("Mock not implemented"); },
    query: async () => { throw new Error("Mock not implemented"); },
    getEventSummary: async () => { throw new Error("Mock not implemented"); },
    getTotalCost: async () => { throw new Error("Mock not implemented"); },
    exportEvents: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockSecretManagerPort(): SecretManagerPort {
  return {
    getSecret: async () => { throw new Error("Mock not implemented"); },
    describeSecret: async () => { throw new Error("Mock not implemented"); },
    rotateSecret: async () => { throw new Error("Mock not implemented"); },
    revokeSecret: async () => { throw new Error("Mock not implemented"); },
    listSecrets: async () => { throw new Error("Mock not implemented"); },
  };
}

export function createMockSandboxPort(): SandboxPort {
  return {
    createSandbox: async () => { throw new Error("Mock not implemented"); },
    destroySandbox: async () => { throw new Error("Mock not implemented"); },
    executeCommand: async () => { throw new Error("Mock not implemented"); },
    getSandboxStatus: async () => { throw new Error("Mock not implemented"); },
    stopSandbox: async () => { throw new Error("Mock not implemented"); },
    listActiveSandboxes: async () => { throw new Error("Mock not implemented"); },
    destroyAllSandboxes: async () => { throw new Error("Mock not implemented"); },
  };
}

export function placeholder(): string {
  return "Port mocks — not yet implemented";
}
