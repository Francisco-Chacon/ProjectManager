import { Module } from "@nestjs/common";
import { RepositoriesController } from "./repositories.controller";
import { RepositoriesService } from "./repositories.service";
import { GitHubDiscoverController } from "./github-discover.controller";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";
import { SettingsModule } from "../settings/settings.module";

@Module({
  imports: [SettingsModule],
  controllers: [RepositoriesController, GitHubDiscoverController],
  providers: [RepositoriesService, PrismaService, CryptoService],
})
export class RepositoriesModule {}
