import { Injectable, NotFoundException, ConflictException, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class UserRepositoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async assign(
    orgId: string,
    userId: string,
    repositoryId: string,
    permission: string,
    createdBy: string,
  ) {
    const repo = await this.prisma.repository.findFirst({
      where: { id: repositoryId, organizationId: orgId },
    });
    if (!repo) throw new NotFoundException("Repositorio no encontrado en la organización");

    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId: orgId },
    });
    if (!user) throw new NotFoundException("Usuario no encontrado en la organización");

    const existing = await this.prisma.userRepository.findUnique({
      where: { userId_repositoryId: { userId, repositoryId } },
    });
    if (existing) throw new ConflictException("El usuario ya tiene acceso a este repositorio");

    const ur = await this.prisma.userRepository.create({
      data: { userId, repositoryId, permission, createdBy },
    });

    await this.audit.log({
      orgId,
      action: "user_repository.assigned",
      resourceType: "user_repository",
      resourceId: ur.id,
      userId: createdBy,
      newValue: { userId, repositoryId, permission },
    });

    return ur;
  }

  async updatePermission(orgId: string, id: string, permission: string, updatedBy: string) {
    const ur = await this.prisma.userRepository.findUnique({ where: { id } });
    if (!ur) throw new NotFoundException("Asignación no encontrada");

    const repo = await this.prisma.repository.findFirst({
      where: { id: ur.repositoryId, organizationId: orgId },
    });
    if (!repo) throw new NotFoundException("Repositorio no encontrado");

    const updated = await this.prisma.userRepository.update({
      where: { id },
      data: { permission },
    });

    await this.audit.log({
      orgId,
      action: "user_repository.permission_updated",
      resourceType: "user_repository",
      resourceId: id,
      userId: updatedBy,
      oldValue: { permission: ur.permission },
      newValue: { permission },
    });

    return updated;
  }

  async remove(orgId: string, id: string, removedBy: string) {
    const ur = await this.prisma.userRepository.findUnique({ where: { id } });
    if (!ur) throw new NotFoundException("Asignación no encontrada");

    const repo = await this.prisma.repository.findFirst({
      where: { id: ur.repositoryId, organizationId: orgId },
    });
    if (!repo) throw new NotFoundException("Repositorio no encontrado");

    await this.audit.log({
      orgId,
      action: "user_repository.removed",
      resourceType: "user_repository",
      resourceId: id,
      userId: removedBy,
      oldValue: { userId: ur.userId, repositoryId: ur.repositoryId },
    });

    await this.prisma.userRepository.delete({ where: { id } });
  }

  async findByUser(orgId: string, userId: string) {
    return this.prisma.userRepository.findMany({
      where: { userId, repository: { organizationId: orgId } },
      include: { repository: true },
    });
  }

  async findByRepository(orgId: string, repositoryId: string) {
    return this.prisma.userRepository.findMany({
      where: { repositoryId, repository: { organizationId: orgId } },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
  }

  async findByOrg(orgId: string) {
    return this.prisma.userRepository.findMany({
      where: { repository: { organizationId: orgId } },
      include: { user: { select: { id: true, email: true, name: true } }, repository: true },
    });
  }

  async checkAccess(userId: string, repositoryId: string, required: string): Promise<boolean> {
    const ur = await this.prisma.userRepository.findUnique({
      where: { userId_repositoryId: { userId, repositoryId } },
    });
    if (!ur) return false;

    if (required === "read") return true;
    if (required === "write") return ur.permission === "write" || ur.permission === "admin";
    if (required === "admin") return ur.permission === "admin";
    return false;
  }

  async assertAccess(userId: string, repositoryId: string, required: string) {
    const has = await this.checkAccess(userId, repositoryId, required);
    if (!has) {
      throw new ForbiddenException("No tenés acceso a este repositorio");
    }
  }
}
