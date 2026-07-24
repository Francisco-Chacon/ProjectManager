import type { OrgId, ProjectId, RepoId } from "@inverai/contracts";

export type MCPToolName =
  | "find_symbol"
  | "find_references"
  | "find_definition"
  | "get_dependencies"
  | "get_impact"
  | "search_code";

export interface MCPSymbol {
  name: string;
  type: string;
  filePath: string;
  lineStart: number;
  lineEnd?: number;
  signature?: string;
  exported: boolean;
}

export interface MCPDependency {
  filePath: string;
  imports: string[];
  dependents: string[];
}

export interface MCPQuery {
  tool: MCPToolName;
  params: Record<string, unknown>;
}

export interface MCPResult {
  tool: MCPToolName;
  results: MCPSymbol[];
  total: number;
  indexKey: string;
  queryTimeMs: number;
}

export interface CodebaseFile {
  filePath: string;
  content: string;
  symbols: MCPSymbol[];
  imports: { source: string; symbols: string[] }[];
  exports: { name: string; type: string }[];
}

export interface CodebaseIndex {
  orgId: OrgId;
  projectId: ProjectId;
  repoId: RepoId;
  commitSha: string;
  builtAt: string;
  files: Map<string, CodebaseFile>;
  symbolIndex: Map<string, MCPSymbol[]>;
  importIndex: Map<string, string[]>;
  stale: boolean;
}
