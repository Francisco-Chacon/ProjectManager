import { CodebaseMCPService } from "./mcp-server";

export interface MCPModuleConfig {
  workspacePrefix?: string;
}

export class CodebaseMemoryMCPModule {
  private static instance: CodebaseMCPService | null = null;

  static initialize(_config?: MCPModuleConfig): CodebaseMCPService {
    if (this.instance) {
      return this.instance;
    }

    this.instance = new CodebaseMCPService();

    return this.instance;
  }

  static getInstance(): CodebaseMCPService {
    if (!this.instance) {
      throw new Error(
        "CodebaseMemoryMCPModule not initialized. Call CodebaseMemoryMCPModule.initialize() first.",
      );
    }
    return this.instance;
  }

  static reset(): void {
    this.instance = null;
  }
}
