import type { OrgId, ProjectId, RepoId } from "@inverai/contracts";
import type {
  CodebaseIndex,
  CodebaseFile,
  MCPQuery,
  MCPResult,
  MCPSymbol,
} from "./mcp.types";

const AUTHORIZED_WORKSPACE_PREFIX =
  process.env["CODEBASE_MEMORY_WORKSPACE"] ?? "/tmp/codebase-memory/";

export class CodebaseMCPService {
  private indices = new Map<string, CodebaseIndex>();

  getIndexKey(orgId: OrgId, projectId: ProjectId, repoId: RepoId): string {
    return `${orgId}:${projectId}:${repoId}`;
  }

  async buildIndex(
    orgId: OrgId,
    projectId: ProjectId,
    repoId: RepoId,
    workspacePath: string,
    commitSha: string,
  ): Promise<void> {
    if (!workspacePath.startsWith(AUTHORIZED_WORKSPACE_PREFIX)) {
      throw new Error(
        `Workspace path must be under ${AUTHORIZED_WORKSPACE_PREFIX}`,
      );
    }

    const indexKey = this.getIndexKey(orgId, projectId, repoId);

    const files = new Map<string, CodebaseFile>();
    const symbolIndex = new Map<string, MCPSymbol[]>();
    const importIndex = new Map<string, string[]>();

    await this.walkAndParse(workspacePath, files, symbolIndex, importIndex);

    const index: CodebaseIndex = {
      orgId,
      projectId,
      repoId,
      commitSha,
      builtAt: new Date().toISOString(),
      files,
      symbolIndex,
      importIndex,
      stale: false,
    };

    this.indices.set(indexKey, index);
  }

  async query(indexKey: string, query: MCPQuery): Promise<MCPResult> {
    const startTime = performance.now();

    const index = this.indices.get(indexKey);
    if (!index) {
      throw new Error(`Index not found for key: ${indexKey}`);
    }

    if (index.stale) {
      throw new Error(`Index is stale for key: ${indexKey}. Rebuild required.`);
    }

    let results: MCPSymbol[] = [];

    switch (query.tool) {
      case "find_symbol":
        results = this.findSymbol(index, query.params);
        break;
      case "find_references":
        results = this.findReferences(index, query.params);
        break;
      case "find_definition":
        results = this.findDefinition(index, query.params);
        break;
      case "get_dependencies":
        results = this.getDependencySymbols(index, query.params);
        break;
      case "get_impact":
        results = this.getImpactSymbols(index, query.params);
        break;
      case "search_code":
        results = this.searchCode(index, query.params);
        break;
      default:
        throw new Error(`Unknown MCP tool: ${query.tool}`);
    }

    const queryTimeMs = Math.round(performance.now() - startTime);

    return {
      tool: query.tool,
      results,
      total: results.length,
      indexKey,
      queryTimeMs,
    };
  }

  async invalidateIndex(indexKey: string): Promise<void> {
    const index = this.indices.get(indexKey);
    if (index) {
      index.stale = true;
    }
  }

  async validateAccess(
    indexKey: string,
    authorizedWorkspace: string,
  ): Promise<boolean> {
    if (!authorizedWorkspace.startsWith(AUTHORIZED_WORKSPACE_PREFIX)) {
      return false;
    }

    const index = this.indices.get(indexKey);
    if (!index) {
      return false;
    }

    if (index.stale) {
      return false;
    }

    return true;
  }

  private async walkAndParse(
    dir: string,
    files: Map<string, CodebaseFile>,
    symbolIndex: Map<string, MCPSymbol[]>,
    importIndex: Map<string, string[]>,
  ): Promise<void> {
    const fm = await import("node:fs/promises");
    const path = await import("node:path");

    let entries;
    try {
      entries = await fm.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    const ignored = [
      "node_modules",
      ".git",
      "dist",
      "build",
      ".next",
      ".turbo",
      "coverage",
      "__pycache__",
      ".venv",
    ];

    for (const entry of entries) {
      if (ignored.includes(entry.name) || entry.name.startsWith(".")) continue;

      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await this.walkAndParse(fullPath, files, symbolIndex, importIndex);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if ([".ts", ".tsx", ".js", ".jsx"].includes(ext)) {
          try {
            const content = await fm.readFile(fullPath, "utf-8");
            const fileData = this.parseFile(fullPath, content);
            files.set(fullPath, fileData);

            for (const sym of fileData.symbols) {
              const key = sym.name.toLowerCase();
              const existing = symbolIndex.get(key) ?? [];
              existing.push(sym);
              symbolIndex.set(key, existing);
            }

            for (const imp of fileData.imports) {
              const deps = importIndex.get(fullPath) ?? [];
              for (const sym of imp.symbols) {
                deps.push(`${imp.source}:${sym}`);
              }
              importIndex.set(fullPath, deps);
            }
          } catch {
            // Skip unparseable files
          }
        }
      }
    }
  }

  private parseFile(filePath: string, content: string): CodebaseFile {
    const lines = content.split("\n");
    const symbols: MCPSymbol[] = [];
    const imports: { source: string; symbols: string[] }[] = [];
    const exports: { name: string; type: string }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!.trim();
      const lineNum = i + 1;

      const importMatch = line.match(
        /^import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)(?:\s*,\s*(?:\{[^}]*\}|\*\s+as\s+\w+|\w+))*\s+from\s+)?['"]([^'"]+)['"]/,
      );
      if (importMatch) {
        const source = importMatch[1] ?? "";
        const symMatch = line.match(/^import\s+\{([^}]+)\}/);
        const symbols: string[] = [];
        if (symMatch && symMatch[1]) {
          symMatch[1].split(",").forEach((s) => {
            const name = s.trim().split(/\s+as\s+/).pop()?.trim();
            if (name) symbols.push(name);
          });
        }
        const defaultMatch = line.match(/^import\s+(\w+)/);
        if (defaultMatch && !line.includes("{") && defaultMatch[1]) {
          symbols.push(defaultMatch[1]);
        }
        imports.push({ source, symbols });
      }

      const exportMatch = line.match(
        /^export\s+(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/,
      );
      if (exportMatch && exportMatch[1]) {
        const exportName = exportMatch[1];
        exports.push({ name: exportName, type: "named" });
        symbols.push({
          name: exportName,
          type: line.includes("class")
            ? "class"
            : line.includes("interface")
              ? "interface"
              : line.includes("type")
                ? "type"
                : line.includes("function")
                  ? "function"
                  : "variable",
          filePath,
          lineStart: lineNum,
          exported: true,
        });
      }
    }

    return { filePath, content, symbols, imports, exports };
  }

  private findSymbol(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const symbolName = (params.symbolName as string)?.toLowerCase();
    const filePath = params.filePath as string | undefined;

    if (!symbolName) return [];

    const candidates = index.symbolIndex.get(symbolName) ?? [];

    if (filePath) {
      return candidates.filter((s) => s.filePath === filePath);
    }

    return candidates;
  }

  private findReferences(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const symbolName = (params.symbolName as string)?.toLowerCase();
    if (!symbolName) return [];

    const results: MCPSymbol[] = [];

    for (const [_filePath, file] of index.files) {
      for (const sym of file.symbols) {
        if (sym.name.toLowerCase().includes(symbolName)) {
          results.push(sym);
        }
      }
    }

    return results;
  }

  private findDefinition(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const symbolName = (params.symbolName as string)?.toLowerCase();
    if (!symbolName) return [];

    const candidates = index.symbolIndex.get(symbolName) ?? [];
    return candidates.filter((s) => s.exported);
  }

  private getDependencySymbols(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const filePath = params.filePath as string | undefined;
    if (!filePath) return [];

    const deps = index.importIndex.get(filePath) ?? [];
    const results: MCPSymbol[] = [];

    for (const dep of deps) {
      const [source, name] = dep.split(":");
      if (name) {
        results.push({
          name,
          type: "unknown",
          filePath: source ?? dep,
          lineStart: 0,
          exported: false,
        });
      }
    }

    return results;
  }

  private getImpactSymbols(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const filePath = params.filePath as string | undefined;
    if (!filePath) return [];

    const results: MCPSymbol[] = [];

    for (const [depPath, deps] of index.importIndex) {
      for (const dep of deps) {
        if (dep.startsWith(filePath)) {
          const definedSymbols = index.files.get(depPath)?.symbols ?? [];
          results.push(...definedSymbols);
        }
      }
    }

    return results;
  }

  private searchCode(
    index: CodebaseIndex,
    params: Record<string, unknown>,
  ): MCPSymbol[] {
    const pattern = params.pattern as string | undefined;
    if (!pattern) return [];

    const results: MCPSymbol[] = [];
    const lowerPattern = pattern.toLowerCase();

    for (const [filePath, file] of index.files) {
      if (file.content.toLowerCase().includes(lowerPattern)) {
        const lines = file.content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          if (lines[i]!.toLowerCase().includes(lowerPattern)) {
            results.push({
              name: filePath,
              type: "file",
              filePath,
              lineStart: i + 1,
              exported: false,
            });
          }
        }
      }
    }

    return results;
  }
}
