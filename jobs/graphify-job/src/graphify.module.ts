import type { ObjectStoragePort } from "@inverai/contracts";
import { GraphifyService } from "./graphify.service.js";
import type { GraphifyDatabase } from "./graphify.service.js";

export interface GraphifyModuleConfig {
  objectStorage: ObjectStoragePort;
  database: GraphifyDatabase;
}

export class GraphifyModule {
  private static instance: GraphifyService | null = null;

  static initialize(config: GraphifyModuleConfig): GraphifyService {
    if (this.instance) {
      return this.instance;
    }

    this.instance = new GraphifyService({
      objectStorage: config.objectStorage,
      db: config.database,
    });

    return this.instance;
  }

  static getInstance(): GraphifyService {
    if (!this.instance) {
      throw new Error(
        "GraphifyModule not initialized. Call GraphifyModule.initialize() first.",
      );
    }
    return this.instance;
  }

  static reset(): void {
    this.instance = null;
  }
}
