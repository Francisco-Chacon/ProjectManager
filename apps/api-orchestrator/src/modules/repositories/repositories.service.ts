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
    return this.prisma.repository.deleteMany({ where: { id, organizationId: orgId } });
  }
}
