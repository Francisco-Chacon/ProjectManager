import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { PasswordValidator } from "./password-validator.service";
import { AuditService } from "../audit/audit.service";
import { PrismaModule } from "../../common/database/prisma.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [AuthController],
  providers: [AuthService, PasswordValidator, AuditService],
  exports: [AuthService, PasswordValidator],
})
export class AuthModule {}
