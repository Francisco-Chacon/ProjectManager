import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

const MAX_RETRIES = 3;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private retryCount = 0;

  async onModuleInit(): Promise<void> {
    await this.connectWithRetry();
  }

  private async connectWithRetry(): Promise<void> {
    while (this.retryCount < MAX_RETRIES) {
      try {
        await this.$connect();
        this.logger.log("Connected to database");
        return;
      } catch (err) {
        this.retryCount++;
        this.logger.warn(`Database connection attempt ${this.retryCount} failed: ${err}`);
        if (this.retryCount >= MAX_RETRIES) throw err;
        await new Promise((r) => setTimeout(r, 2_000 * this.retryCount));
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async setOrgContext(orgId: string): Promise<void> {
    try {
      await this.$executeRawUnsafe("SELECT set_config('app.current_organization_id', $1, true)", orgId);
    } catch (err) {
      this.logger.warn(`Could not set org context: ${err}`);
    }
  }

  async clearOrgContext(): Promise<void> {
    try {
      await this.$executeRawUnsafe("SELECT set_config('app.current_organization_id', '', true)");
    } catch {
      // handled gracefully
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.$queryRawUnsafe("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }
}
