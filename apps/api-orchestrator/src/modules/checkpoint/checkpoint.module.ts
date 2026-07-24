import { Module, Global } from "@nestjs/common";
import { PrismaModule } from "../../common/database/prisma.module";
import { CheckpointService } from "./checkpoint.service";

@Global()
@Module({
  imports: [PrismaModule],
  providers: [CheckpointService],
  exports: [CheckpointService],
})
export class CheckpointModule {}
