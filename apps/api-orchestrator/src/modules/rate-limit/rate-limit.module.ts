import { Module } from "@nestjs/common";
import { CacheModule } from "@nestjs/cache-manager";
import { PrismaModule } from "../../common/database/prisma.module";
import { RateLimitService } from "./rate-limit.service";

@Module({
  imports: [PrismaModule, CacheModule.register({ ttl: 30_000 })],
  providers: [RateLimitService],
  exports: [RateLimitService],
})
export class RateLimitModule {}
