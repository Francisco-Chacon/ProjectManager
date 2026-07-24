import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["review", "disabled", "archived"],
  review: ["approved", "draft", "disabled"],
  approved: ["disabled", "archived"],
  disabled: ["draft", "archived"],
  archived: [],
};

@Injectable()
export class SkillService {
  constructor(private readonly prisma: PrismaService) {}

  async create(orgId: string, data: {
    name: string;
    description: string;
    source?: string;
    sourceUrl?: string;
    sourceCommit?: string;
    tools?: string[];
    permissions?: string[];
  }) {
    return this.prisma.skill.create({
      data: {
        organizationId: orgId,
        name: data.name,
        description: data.description,
        source: data.source ?? null,
        sourceUrl: data.sourceUrl ?? null,
        sourceCommit: data.sourceCommit ?? null,
        status: "draft",
        version: 1,
        tools: data.tools ?? [],
        permissions: data.permissions ?? [],
      },
    });
  }

  async findAll(orgId: string) {
    return this.prisma.skill.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    return this.prisma.skill.findFirst({
      where: { id, organizationId: orgId },
    });
  }

  async update(id: string, orgId: string, data: Record<string, unknown>) {
    return this.prisma.skill.updateMany({
      where: { id, organizationId: orgId },
      data,
    });
  }

  async review(id: string, orgId: string, reviewedBy: string, status: string) {
    const skill = await this.prisma.skill.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!skill) throw new Error("Skill not found");

    const allowed = VALID_TRANSITIONS[skill.status] ?? [];
    if (!allowed.includes(status)) {
      throw new Error(`Invalid transition from ${skill.status} to ${status}`);
    }

    return this.prisma.skill.update({
      where: { id },
      data: { status, reviewedBy },
    });
  }

  async approve(id: string, orgId: string, approvedBy: string) {
    const skill = await this.prisma.skill.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!skill) throw new Error("Skill not found");

    const allowed = VALID_TRANSITIONS[skill.status] ?? [];
    if (!allowed.includes("approved")) {
      throw new Error(`Invalid transition from ${skill.status} to approved`);
    }

    return this.prisma.skill.update({
      where: { id },
      data: { status: "approved", approvedBy, updatedAt: new Date() },
    });
  }

  async disable(id: string, orgId: string) {
    const skill = await this.prisma.skill.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!skill) throw new Error("Skill not found");

    const allowed = VALID_TRANSITIONS[skill.status] ?? [];
    if (!allowed.includes("disabled")) {
      throw new Error(`Invalid transition from ${skill.status} to disabled`);
    }

    return this.prisma.skill.update({
      where: { id },
      data: { status: "disabled" },
    });
  }

  async archive(id: string, orgId: string) {
    const skill = await this.prisma.skill.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!skill) throw new Error("Skill not found");

    const allowed = VALID_TRANSITIONS[skill.status] ?? [];
    if (!allowed.includes("archived")) {
      throw new Error(`Invalid transition from ${skill.status} to archived`);
    }

    return this.prisma.skill.update({
      where: { id },
      data: { status: "archived" },
    });
  }
}
