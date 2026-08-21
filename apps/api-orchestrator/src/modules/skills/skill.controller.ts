import { Controller, Get, Post, Patch, Param, Body, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { SkillService } from "./skill.service";
import type { Prisma } from "@prisma/client";

@ApiTags("Skills")
@Controller("skills")
@Permissions("admin_skills:ver")
export class SkillController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly skillService: SkillService,
  ) {}

  @Post("import")
  async importFromRepo(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: { repoUrl: string },
  ) {
    return this.skillService.importFromRepo(orgId, dto.repoUrl || "https://github.com/addyosmani/agent-skills.git");
  }

  @Get()
  async findAll(
    @CurrentUser("organizationId") orgId: string,
    @Query("status") status?: string,
  ) {
    return this.prisma.skill.findMany({
      where: { organizationId: orgId, ...(status ? { status } : {}) },
    });
  }

  @Post()
  async create(
    @CurrentUser("organizationId") orgId: string,
    @CurrentUser("id") userId: string,
    @Body() dto: { name: string; description: string; tools?: string[]; permissions?: string[]; source?: string; sourceUrl?: string; sourceCommit?: string },
  ) {
    return this.prisma.skill.create({
      data: {
        organizationId: orgId,
        name: dto.name,
        description: dto.description,
        tools: (dto.tools ?? []) as Prisma.InputJsonValue,
        permissions: (dto.permissions ?? []) as Prisma.InputJsonValue,
        source: dto.source ?? null,
        sourceUrl: dto.sourceUrl ?? null,
        sourceCommit: dto.sourceCommit ?? null,
        status: "draft",
        createdBy: userId,
      },
    });
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    return this.prisma.skill.findFirst({ where: { id, organizationId: orgId } });
  }

  @Patch(":id")
  async update(@Param("id") id: string, @CurrentUser("organizationId") orgId: string, @Body() dto: Record<string, unknown>) {
    return this.prisma.skill.update({ where: { id }, data: dto });
  }

  @Patch(":id/status")
  async updateStatus(@Param("id") id: string, @CurrentUser("organizationId") orgId: string, @Body() dto: { status: string }) {
    const skill = await this.prisma.skill.findFirst({ where: { id, organizationId: orgId } });
    if (!skill) throw new Error("Skill not found");

    const validTransitions: Record<string, string[]> = {
      draft: ["review", "disabled", "archived"],
      review: ["approved", "draft", "disabled"],
      approved: ["disabled", "archived"],
      disabled: ["draft", "archived"],
      archived: [],
    };

    const allowed = validTransitions[skill.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new Error(`Invalid transition from ${skill.status} to ${dto.status}`);
    }

    return this.prisma.skill.update({
      where: { id },
      data: { status: dto.status, ...(dto.status === "approved" ? { approvedBy: skill.createdBy } : {}) },
    });
  }

  @Post(":id/review")
  async submitReview(@Param("id") id: string, @CurrentUser("organizationId") _orgId: string) {
    return this.prisma.skill.update({ where: { id }, data: { status: "review" } });
  }

  @Post(":id/approve")
  async approve(@Param("id") id: string, @CurrentUser("organizationId") _orgId: string, @CurrentUser("id") userId: string) {
    return this.prisma.skill.update({ where: { id }, data: { status: "approved", approvedBy: userId } });
  }

  @Post(":id/disable")
  async disable(@Param("id") id: string, @CurrentUser("organizationId") _orgId: string) {
    return this.prisma.skill.update({ where: { id }, data: { status: "disabled" } });
  }

  @Post(":id/archive")
  async archive(@Param("id") id: string, @CurrentUser("organizationId") _orgId: string) {
    return this.prisma.skill.update({ where: { id }, data: { status: "archived" } });
  }
}
