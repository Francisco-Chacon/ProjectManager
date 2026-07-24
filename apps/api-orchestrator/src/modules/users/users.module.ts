import { Module } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { UsersController } from "./users.controller";
import { MailService } from "./mail.service";
import { AuditService } from "../audit/audit.service";

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [MailService, AuditService],
  exports: [MailService],
})
export class UsersModule {}
