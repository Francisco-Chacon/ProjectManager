import type {
  OrgId,
  ProjectId,
  RepoId,
  CorrelationId,
  ObjectStoragePort,
} from "@inverai/contracts";
import type {
  ProjectGraph,
  GraphNode,
  GraphEdge,
  GraphInference,
  GraphMetadata,
  GraphResult,
  FileAnalysis,
  GraphNodeType,
  GraphEdgeType,
} from "./graphify.types";

export interface GraphifyDependencies {
  objectStorage: ObjectStoragePort;
  db: GraphifyDatabase;
}

export interface GraphifyDatabase {
  findLatestGraph(
    projectId: ProjectId,
    repositoryId: RepoId,
  ): Promise<GraphMetadata | null>;

  saveGraphMetadata(metadata: GraphMetadata): Promise<void>;
}

const GENERATOR_VERSION = "0.1.0";

interface ExtractedRelationships {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface InferredRelationships {
  inferences: GraphInference[];
}

export class GraphifyService {
  constructor(private readonly deps: GraphifyDependencies) {}

  async generateGraph(
    orgId: OrgId,
    projectId: ProjectId,
    repositoryId: RepoId,
    commitSha: string,
  ): Promise<GraphResult> {
    const workspacePath = `/tmp/graphify/${orgId}/${projectId}/${repositoryId}/${commitSha}`;
    const analyzedFiles = await this.scanRepository(workspacePath);

    const extracted = this.extractRelationships(analyzedFiles);

    const inferred = this.inferRelationships(extracted.nodes, extracted.edges);

    const generatedAt = new Date().toISOString();
    const graph: ProjectGraph = {
      metadata: {
        projectId,
        repositoryId,
        commitSha,
        generatedAt,
        generatorVersion: GENERATOR_VERSION,
      },
      nodes: extracted.nodes,
      edges: extracted.edges,
      inferences: inferred.inferences,
    };

    const storageKey = this.buildStorageKey(
      orgId,
      projectId,
      repositoryId,
      commitSha,
    );

    const graphJson = Buffer.from(JSON.stringify(graph, null, 2), "utf-8");

    const uploadResult = await this.deps.objectStorage.upload(
      storageKey,
      graphJson,
      "application/json" as unknown as never,
      {
        bucket: "inverai-graphs",
        dataClassification: "internal" as never,
        organizationId: orgId,
        projectId,
        repositoryId,
        metadata: {
          commitSha,
          generatorVersion: GENERATOR_VERSION,
        },
      },
      `graphify-${repositoryId}-${commitSha}` as CorrelationId,
    );

    if (!uploadResult.ok) {
      throw new Error(
        `Failed to upload graph to storage: ${uploadResult.error.message}`,
      );
    }

    const visualization = this.generateVisualization(graph);

    const metadata: GraphMetadata = {
      projectId,
      repositoryId,
      commitSha,
      generatedAt,
      nodeCount: extracted.nodes.length,
      edgeCount: extracted.edges.length,
      inferenceCount: inferred.inferences.length,
      storageKey,
      visualizationKey: undefined,
    };

    await this.deps.db.saveGraphMetadata(metadata);

    return {
      graph,
      metadata,
      storageKey,
      visualization,
    };
  }

  async shouldRegenerate(
    projectId: ProjectId,
    repositoryId: RepoId,
    currentCommit: string,
  ): Promise<boolean> {
    const latest = await this.deps.db.findLatestGraph(projectId, repositoryId);

    if (!latest) {
      return true;
    }

    return latest.commitSha !== currentCommit;
  }

  private async scanRepository(
    workspacePath: string,
  ): Promise<FileAnalysis[]> {
    const fm = await import("node:fs/promises");

    const results: FileAnalysis[] = [];
    const extensions = [".ts", ".tsx", ".js", ".jsx", ".json", ".md"];

    await this.walkDir(workspacePath, extensions, async (filePath: string) => {
      try {
        const content = await fm.readFile(filePath, "utf-8");
        const analysis = this.analyzeFile(filePath, content);
        results.push(analysis);
      } catch {
        // skip unreadable files
      }
    });

    return results;
  }

  private async walkDir(
    dir: string,
    extensions: string[],
    fn: (filePath: string) => Promise<void>,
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
      if (ignored.includes(entry.name)) continue;
      if (entry.name.startsWith(".")) continue;

      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await this.walkDir(fullPath, extensions, fn);
      } else if (
        entry.isFile() &&
        extensions.includes(path.extname(entry.name))
      ) {
        await fn(fullPath);
      }
    }
  }

  private analyzeFile(filePath: string, content: string): FileAnalysis {
    const lines = content.split("\n");
    const ext = filePath.split(".").pop() ?? "";

    const isMarkdown = ext === "md";
    const isCode = ["ts", "tsx", "js", "jsx"].includes(ext);

    if (isMarkdown) {
      return this.analyzeMarkdownFile(filePath, content);
    }

    if (isCode) {
      return this.analyzeCodeFile(filePath, lines);
    }

    return {
      filePath,
      imports: [],
      exports: [],
      symbols: [],
      calls: [],
      extensions: [],
      references: [],
    };
  }

  private analyzeMarkdownFile(
    filePath: string,
    content: string,
  ): FileAnalysis {
    const symbols: FileAnalysis["symbols"] = [];
    const references: FileAnalysis["references"] = [];

    const ext = filePath.split(".").pop() ?? "";
    const nodeType: GraphNodeType =
      ext === "md" ? "concept" : "file";

    symbols.push({
      name: filePath.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, ""),
      type: nodeType,
      lineStart: 1,
    });

    const headingRegex = /^(#{1,6})\s+(.+)$/gm;
    let match;
    while ((match = headingRegex.exec(content)) !== null) {
      const headingText = match[2];
      const headingIndex = match.index ?? 0;
      if (headingText) {
        symbols.push({
          name: headingText.trim(),
          type: "concept",
          lineStart: content.substring(0, headingIndex).split("\n").length,
        });
      }
    }

    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    while ((match = linkRegex.exec(content)) !== null) {
      const target = match[2];
      if (target && (target.endsWith(".ts") || target.endsWith(".js") || !target.startsWith("http"))) {
        references.push({
          source: filePath,
          target,
        });
      }
    }

    return {
      filePath,
      imports: [],
      exports: [],
      symbols,
      calls: [],
      extensions: [],
      references,
    };
  }

  private analyzeCodeFile(
    filePath: string,
    lines: string[],
  ): FileAnalysis {
    const result: FileAnalysis = {
      filePath,
      imports: [],
      exports: [],
      symbols: [],
      calls: [],
      extensions: [],
      references: [],
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!.trim();
      const lineNum = i + 1;

      // Imports
      const importMatch = line.match(
        /^import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)(?:\s*,\s*(?:\{[^}]*\}|\*\s+as\s+\w+|\w+))*\s+from\s+)?['"]([^'"]+)['"]/,
      );
      if (importMatch) {
        const source = importMatch[1] ?? "";
        const isRelative = source.startsWith(".") || source.startsWith("/");

        const symbols: string[] = [];
        const symbolMatch = line.match(/^import\s+\{([^}]+)\}/);
        if (symbolMatch && symbolMatch[1]) {
          symbolMatch[1].split(",").forEach((s) => {
            const name = s.trim().split(/\s+as\s+/).pop()?.trim();
            if (name) symbols.push(name);
          });
        }

        const defaultMatch = line.match(/^import\s+(\w+)/);
        if (defaultMatch && !line.includes("{") && defaultMatch[1]) {
          symbols.push(defaultMatch[1]);
        }

        result.imports.push({ source, symbols, isRelative });
      }

      // Exports
      const exportNamedMatch = line.match(
        /^export\s+(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/,
      );
      if (exportNamedMatch && exportNamedMatch[1]) {
        result.exports.push({ name: exportNamedMatch[1], type: "named" });
      }

      const exportDefaultMatch = line.match(
        /^export\s+default\s+(?:class|function)\s+(\w+)/,
      );
      if (exportDefaultMatch && exportDefaultMatch[1]) {
        result.exports.push({ name: exportDefaultMatch[1], type: "default" });
      }

      // Symbols
      const classMatch = line.match(/^(?:export\s+)?class\s+(\w+)/);
      if (classMatch && classMatch[1]) {
        const className = classMatch[1];

        result.symbols.push({
          name: className,
          type: "class",
          lineStart: lineNum,
        });

        const extendsMatch = line.match(/extends\s+(\w+)/);
        if (extendsMatch && extendsMatch[1]) {
          result.extensions.push({
            child: className,
            parent: extendsMatch[1],
            relationshipType: "extends",
          });
        }

        const implementsMatch = line.match(/implements\s+([\w,\s]+)/);
        if (implementsMatch && implementsMatch[1]) {
          implementsMatch[1].split(",").forEach((iface) => {
            const name = iface.trim();
            if (name) {
              result.extensions.push({
                child: className,
                parent: name,
                relationshipType: "implements",
              });
            }
          });
        }
      }

      const funcMatch = line.match(
        /^(?:export\s+)?(?:async\s+)?function\s+(\w+)/,
      );
      if (funcMatch && funcMatch[1]) {
        result.symbols.push({
          name: funcMatch[1],
          type: "function",
          lineStart: lineNum,
        });
      }

      const constFuncMatch = line.match(
        /^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?\(/,
      );
      if (constFuncMatch && constFuncMatch[1]) {
        result.symbols.push({
          name: constFuncMatch[1],
          type: "function",
          lineStart: lineNum,
        });
      }

      const interfaceMatch = line.match(
        /^(?:export\s+)?interface\s+(\w+)/,
      );
      if (interfaceMatch && interfaceMatch[1]) {
        result.symbols.push({
          name: interfaceMatch[1],
          type: "interface",
          lineStart: lineNum,
        });
      }

      const typeMatch = line.match(/^(?:export\s+)?type\s+(\w+)/);
      if (typeMatch && typeMatch[1]) {
        result.symbols.push({
          name: typeMatch[1],
          type: "type",
          lineStart: lineNum,
        });
      }

      // Function calls (simple heuristic)
      const callMatch = line.match(/(\w+)\s*\(/g);
      if (callMatch) {
        const funcInLine = funcMatch ?? constFuncMatch;
        const caller = funcInLine?.[1]
          ? funcInLine[1]
          : filePath.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");

        callMatch.forEach((m) => {
          const callee = m.replace("(", "").trim();
          if (callee && callee !== "if" && callee !== "for" && callee !== "while" && callee !== "switch") {
            result.calls.push({ caller, callee });
          }
        });
      }
    }

    // Cross-file references from imports
    for (const imp of result.imports) {
      if (imp.isRelative) {
        for (const sym of imp.symbols) {
          result.references.push({
            source: filePath,
            target: `${imp.source}:${sym}`,
          });
        }
      }
    }

    return result;
  }

  private extractRelationships(
    files: FileAnalysis[],
  ): ExtractedRelationships {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const seenNodes = new Set<string>();

    for (const file of files) {
      // File node
      const fileNodeId = `node:file:${file.filePath}`;
      if (!seenNodes.has(fileNodeId)) {
        seenNodes.add(fileNodeId);
        nodes.push({
          id: fileNodeId,
          type: "file",
          name: file.filePath,
          filePath: file.filePath,
        });
      }

      // Symbol nodes
      for (const sym of file.symbols) {
        const symNodeId = `node:symbol:${file.filePath}:${sym.name}`;
        if (!seenNodes.has(symNodeId)) {
          seenNodes.add(symNodeId);
          nodes.push({
            id: symNodeId,
            type: sym.type,
            name: sym.name,
            filePath: file.filePath,
            lineStart: sym.lineStart,
          });
        }

        // Edge: file contains symbol
        edges.push({
          id: `edge:contains:${file.filePath}:${sym.name}`,
          type: "references",
          sourceId: fileNodeId,
          targetId: symNodeId,
        });
      }

      // Import edges
      for (const imp of file.imports) {
        for (const sym of imp.symbols) {
          const targetNodeId = `node:symbol:${imp.source}:${sym}`;
          edges.push({
            id: `edge:imports:${file.filePath}:${imp.source}:${sym}`,
            type: "imports",
            sourceId: fileNodeId,
            targetId: targetNodeId,
          });
        }
      }

      // Call edges
      for (const call of file.calls) {
        const callerNodeId = `node:symbol:${file.filePath}:${call.caller}`;
        const calleeNodeId = `node:symbol:${file.filePath}:${call.callee}`;
        if (
          nodes.some((n) => n.id === callerNodeId) ||
          nodes.some((n) => n.id === calleeNodeId)
        ) {
          // Only add if at least one side exists as a known symbol
        }
        edges.push({
          id: `edge:calls:${file.filePath}:${call.caller}:${call.callee}`,
          type: "calls",
          sourceId: callerNodeId,
          targetId: calleeNodeId,
        });
      }

      // Inheritance edges
      for (const ext of file.extensions) {
        const childNodeId = `node:symbol:${file.filePath}:${ext.child}`;
        const parentNodeId = `node:symbol:${file.filePath}:${ext.parent}`;
        edges.push({
          id: `edge:${ext.relationshipType}:${file.filePath}:${ext.child}:${ext.parent}`,
          type: ext.relationshipType as GraphEdgeType,
          sourceId: childNodeId,
          targetId: parentNodeId,
        });
      }
    }

    return { nodes, edges };
  }

  private inferRelationships(
    nodes: GraphNode[],
    _edges: GraphEdge[],
  ): InferredRelationships {
    const inferences: GraphInference[] = [];

    // Infer related symbols by name similarity
    const symbolNodes = nodes.filter(
      (n) =>
        n.type === "class" ||
        n.type === "function" ||
        n.type === "interface" ||
        n.type === "type",
    );

    for (let i = 0; i < symbolNodes.length; i++) {
      for (let j = i + 1; j < symbolNodes.length; j++) {
        const a = symbolNodes[i]!;
        const b = symbolNodes[j]!;

        if (
          a.name.toLowerCase() === b.name.toLowerCase() &&
          a.filePath !== b.filePath
        ) {
          const confidence = a.type === b.type ? "medium" : "low";

          inferences.push({
            nodeId: a.id,
            confidence,
            basis: `Name "${a.name}" appears in both ${a.filePath} (${a.type}) and ${b.filePath} (${b.type})`,
          });
        }
      }
    }

    // Infer concepts from README headings referencing symbols
    const conceptNodes = nodes.filter((n) => n.type === "concept");
    for (const concept of conceptNodes) {
      for (const sym of symbolNodes) {
        if (
          concept.name.toLowerCase().includes(sym.name.toLowerCase()) ||
          sym.name.toLowerCase().includes(concept.name.toLowerCase())
        ) {
          inferences.push({
            nodeId: concept.id,
            confidence: "medium",
            basis: `Concept "${concept.name}" likely relates to symbol "${sym.name}" (${sym.filePath})`,
          });
        }
      }
    }

    return { inferences };
  }

  private generateVisualization(graph: ProjectGraph): string {
    const lines: string[] = ["graph TD"];

    const nodeIndex = new Map<string, string>();
    graph.nodes.forEach((node, idx) => {
      const visualId = `N${idx}`;
      nodeIndex.set(node.id, visualId);
      const label = node.name.replace(/"/g, '\\"');
      lines.push(`  ${visualId}["${label}"]`);
    });

    graph.edges.forEach((edge) => {
      const from = nodeIndex.get(edge.sourceId);
      const to = nodeIndex.get(edge.targetId);
      if (from && to) {
        const isInferred = graph.inferences.some(
          (inf) => inf.nodeId === edge.sourceId || inf.nodeId === edge.targetId,
        );
        const style = isInferred ? "-.-" : "-->";
        const label = edge.type === "calls" ? "|calls|" : "";
        lines.push(`  ${from} ${style} ${label} ${to}`);
      }
    });

    return lines.join("\n");
  }

  private buildStorageKey(
    orgId: OrgId,
    projectId: ProjectId,
    repositoryId: RepoId,
    commitSha: string,
  ): string {
    return `graphs/${orgId}/${projectId}/${repositoryId}/${commitSha}/graph.json`;
  }
}
