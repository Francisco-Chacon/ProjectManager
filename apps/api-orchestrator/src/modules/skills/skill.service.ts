import { Injectable } from "@nestjs/common";
import { execSync } from "node:child_process";
import { readFileSync, rmSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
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

  async importFromRepo(orgId: string, repoUrl: string): Promise<{ imported: number; skipped: number; errors: string[] }> {
    const errors: string[] = [];
    const cloneDir = join(tmpdir(), `agent-skills-${randomUUID()}`);
    const commitRef = repoUrl.split("/").pop() ?? "";

    try {
      // Clonar shallow para rapidez
      execSync(`git clone --depth=1 ${repoUrl} ${cloneDir}`, { stdio: "pipe" });

      // Buscar carpeta skills en la raíz o en subdirectorios (ej: qa-glass/skills)
      let skillsDir = join(cloneDir, "skills");
      if (!existsSync(skillsDir)) {
        const found = await this.findSkillsDir(cloneDir);
        if (found) skillsDir = found;
      }
      if (!existsSync(skillsDir)) {
        return { imported: 0, skipped: 0, errors: ["El repo no tiene carpeta 'skills'"] };
      }

      // Obtener commit hash
      let commitHash = "";
      try {
        commitHash = execSync(`git -C ${cloneDir} rev-parse HEAD`).toString().trim();
      } catch { /* noop */ }

      // Cargar skills existentes para evitar duplicados
      const existing = await this.prisma.skill.findMany({
        where: { organizationId: orgId },
        select: { name: true },
      });
      const existingNames = new Set(existing.map((s) => s.name));

      const skillFolders = readdirSync(skillsDir).filter((d) => {
        const full = join(skillsDir, d);
        return statSync(full).isDirectory() && existsSync(join(full, "SKILL.md"));
      });

      let imported = 0;
      let skipped = 0;

      for (const folder of skillFolders) {
        try {
          const content = readFileSync(join(skillsDir, folder, "SKILL.md"), "utf-8");
          const parsed = this.parseSkillMd(content, folder);

          if (existingNames.has(parsed.name)) {
            skipped++;
            continue;
          }

          await this.prisma.skill.create({
            data: {
              organizationId: orgId,
              name: parsed.name,
              description: parsed.description,
              source: "agent-skills",
              sourceUrl: repoUrl,
              sourceCommit: commitHash || null,
              status: "draft",
              version: 1,
              tools: [],
              permissions: [],
            },
          });
          existingNames.add(parsed.name);
          imported++;
        } catch (err) {
          errors.push(`${folder}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      return { imported, skipped, errors };
    } finally {
      try { rmSync(cloneDir, { recursive: true, force: true }); } catch { /* noop */ }
    }
  }

  private parseSkillMd(content: string, fallbackName: string): { name: string; description: string } {
    // Formato esperado: frontmatter YAML delimitado por --- al inicio
    const frontmatter = content.match(/^---\n([\s\S]*?)\n---/);
    const fields: Record<string, string> = {};

    if (frontmatter && frontmatter[1]) {
      for (const line of frontmatter[1].split("\n")) {
        const idx = line.indexOf(":");
        if (idx > 0) {
          const key = line.slice(0, idx).trim();
          const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
          if (key) fields[key] = value;
        }
      }
    }

    return {
      name: fields["name"]?.trim() || fallbackName,
      description: fields["description"]?.trim() || "Skill importada desde repositorio",
    };
  }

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

  private async findSkillsDir(root: string): Promise<string | null> {
    const { readdirSync } = await import("node:fs");
    let queue = [root];
    // Limitar profundidad a 3 niveles para no recorrer todo el repo.
    for (let depth = 0; depth < 3 && queue.length > 0; depth++) {
      const next: string[] = [];
      for (const dir of queue) {
        const skills = join(dir, "skills");
        if (existsSync(skills)) return skills;
        let entries: string[];
        try {
          entries = readdirSync(dir, { withFileTypes: true })
            .filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules")
            .map((e) => join(dir, e.name));
        } catch {
          entries = [];
        }
        next.push(...entries);
      }
      queue = next;
    }
    return null;
  }
}
