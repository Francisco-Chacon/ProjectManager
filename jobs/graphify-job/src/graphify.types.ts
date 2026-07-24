import type { ProjectId, RepoId } from "@inverai/contracts";

export type ConfidenceLevel = "high" | "medium" | "low";

export type GraphNodeType =
  | "file"
  | "module"
  | "class"
  | "function"
  | "interface"
  | "type"
  | "concept";

export type GraphEdgeType =
  | "imports"
  | "calls"
  | "extends"
  | "implements"
  | "references"
  | "exports";

export interface GraphNode {
  id: string;
  type: GraphNodeType;
  name: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  metadata?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  type: GraphEdgeType;
  sourceId: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

export interface GraphInference {
  nodeId: string;
  confidence: ConfidenceLevel;
  basis: string;
}

export interface ProjectGraph {
  metadata: {
    projectId: ProjectId;
    repositoryId: RepoId;
    commitSha: string;
    generatedAt: string;
    generatorVersion: string;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
  inferences: GraphInference[];
}

export interface GraphMetadata {
  projectId: ProjectId;
  repositoryId: RepoId;
  commitSha: string;
  generatedAt: string;
  nodeCount: number;
  edgeCount: number;
  inferenceCount: number;
  storageKey: string;
  visualizationKey?: string;
}

export interface GraphResult {
  graph: ProjectGraph;
  metadata: GraphMetadata;
  storageKey: string;
  visualization?: string;
}

export interface FileAnalysis {
  filePath: string;
  imports: { source: string; symbols: string[]; isRelative: boolean }[];
  exports: { name: string; type: "named" | "default" }[];
  symbols: { name: string; type: GraphNodeType; lineStart: number; lineEnd?: number }[];
  calls: { caller: string; callee: string }[];
  extensions: { child: string; parent: string; relationshipType: "extends" | "implements" }[];
  references: { source: string; target: string }[];
}
