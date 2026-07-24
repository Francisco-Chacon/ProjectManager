import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { UserRepositoryController } from "./user-repository.controller";
import { UserRepositoryService } from "./user-repository.service";
import { AuditService } from "../audit/audit.service";

@Module({
  imports: [PrismaModule],
  controllers: [UserRepositoryController],
  providers: [UserRepositoryService, AuditService],
  exports: [UserRepositoryService],
})
export class UserRepositoriesModule {}
