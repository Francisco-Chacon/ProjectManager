import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { ProxyController } from "./proxy.controller";
import { RolesController } from "./roles.controller";

@Module({
  controllers: [AdminController, ProxyController, RolesController],
  providers: [AdminService],
})
export class AdminModule {}
