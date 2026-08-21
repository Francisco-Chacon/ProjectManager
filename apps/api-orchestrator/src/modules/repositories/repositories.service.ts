import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class RepositoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(orgId: string) {
    return this.prisma.repository.findMany({ where: { organizationId: orgId } });
  }

  async findOne(id: string, orgId: string) {
    return this.prisma.repository.findFirst({ where: { id, organizationId: orgId } });
  }

  async remove(id: string, orgId: string) {
    await this.prisma.$transaction(async (tx) => {
      const taskIds = await tx.task.findMany({
        where: { repositoryId: id, organizationId: orgId },
        select: { id: true },
      }).then((rows) => rows.map((r) => r.id));

      if (taskIds.length > 0) {
        await tx.agentRun.deleteMany({ where: { taskId: { in: taskIds } } });
      }

      await tx.pullRequest.deleteMany({ where: { repositoryId: id } });
      await tx.graph.deleteMany({ where: { repositoryId: id } });
      await tx.userRepository.deleteMany({ where: { repositoryId: id } });
      await tx.task.deleteMany({ where: { repositoryId: id, organizationId: orgId } });
      await tx.requirement.updateMany({
        where: { repositoryId: id, organizationId: orgId },
        data: { repositoryId: null },
      });

      const result = await tx.repository.deleteMany({ where: { id, organizationId: orgId } });
      if (result.count === 0) throw new Error("Repository not found");
    });

    return { deleted: true, id };
  }
}
