import { SkillOptService } from "./skillopt.service.js";

export class SkillOptModule {
  private static instance: SkillOptService | null = null;

  static initialize(): SkillOptService {
    if (this.instance) {
      return this.instance;
    }

    this.instance = new SkillOptService();

    return this.instance;
  }

  static getInstance(): SkillOptService {
    if (!this.instance) {
      throw new Error(
        "SkillOptModule not initialized. Call SkillOptModule.initialize() first.",
      );
    }
    return this.instance;
  }

  static reset(): void {
    this.instance = null;
  }
}
