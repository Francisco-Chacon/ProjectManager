import { Controller, Get, Post, Put, Patch, Delete, Param, Body } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../common/database/prisma.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";

const MODULES = [
  { module: "dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { module: "chat", label: "Chat / Conversaciones", icon: "MessageSquare" },
  { module: "requirements", label: "Requerimientos", icon: "FileText" },
  { module: "tasks", label: "Tareas", icon: "CheckSquare" },
  { module: "repositories", label: "Repositorios", icon: "FolderGit2" },
  { module: "pull_requests", label: "Pull Requests", icon: "GitBranch" },
  { module: "admin_users", label: "Usuarios", icon: "Users", group: "Administración" },
  { module: "admin_organizations", label: "Organizaciones", icon: "Building2", group: "Administración" },
  { module: "admin_projects", label: "Proyectos", icon: "FolderKanban", group: "Administración" },
  { module: "admin_repositories", label: "Repos (Admin)", icon: "FolderGit2", group: "Administración" },
  { module: "admin_providers", label: "Proveedores", icon: "Zap", group: "Administración" },
  { module: "admin_budgets", label: "Presupuestos", icon: "DollarSign", group: "Administración" },
  { module: "admin_skills", label: "Skills", icon: "Bot", group: "Administración" },
  { module: "admin_roles", label: "Roles y Permisos", icon: "Shield", group: "Administración" },
  { module: "admin_audit", label: "Auditoría", icon: "ScrollText", group: "Administración" },
  { module: "admin_components", label: "Componentes", icon: "Code2", group: "Administración" },
  { module: "admin_settings", label: "Ajustes (API Keys, SMTP)", icon: "Settings", group: "Administración" },
  { module: "memory", label: "Memoria", icon: "Brain" },
  { module: "rag", label: "RAG / Búsqueda", icon: "Search" },
];

// Permissions match real UI actions per module
const MODULE_PERMISSIONS: Record<string, string[]> = {
  dashboard: ["ver"],
  chat: ["ver", "enviar_mensajes", "adjuntar_archivos", "usar_ia"],
  requirements: ["ver", "crear", "editar", "aprobar", "rechazar", "vincular_issue", "eliminar"],
  tasks: ["ver", "crear", "ejecutar", "cancelar", "eliminar"],
  repositories: ["ver"],
  pull_requests: ["ver", "comentar", "eliminar"],
  admin_users: ["ver", "invitar", "editar_roles"],
  admin_organizations: ["ver", "crear", "editar"],
  admin_projects: ["ver", "crear", "editar", "eliminar"],
  admin_repositories: ["ver", "autorizar", "revocar"],
  admin_providers: ["ver", "crear", "editar", "eliminar"],
  admin_budgets: ["ver", "crear", "editar", "eliminar"],
  admin_skills: ["ver", "crear", "editar", "aprobar", "deshabilitar", "archivar", "importar"],
  admin_roles: ["ver", "crear", "editar", "eliminar"],
  admin_audit: ["ver", "exportar"],
  admin_components: ["ver", "registrar", "aprobar"],
  admin_settings: ["ver", "editar_api_keys", "editar_github_app", "editar_smtp", "editar_forgejo", "editar_sandbox", "probar_email"],
  memory: ["ver", "crear", "editar", "archivar", "eliminar", "exportar"],
  rag: ["ver", "ingestar", "consultar", "invalidar"],
};

const PERMISSION_LABELS: Record<string, string> = {
  ver: "Ver",
  crear: "Crear",
  editar: "Editar",
  eliminar: "Eliminar",
  aprobar: "Aprobar",
  rechazar: "Rechazar",
  ejecutar: "Ejecutar tarea",
  cancelar: "Cancelar",
  comentar: "Comentar",
  invitar: "Invitar usuario",
  editar_roles: "Editar roles",
  autorizar: "Autorizar repo",
  revocar: "Revocar acceso",
  deshabilitar: "Deshabilitar",
  archivar: "Archivar",
  importar: "Importar",
  exportar: "Exportar",
  registrar: "Registrar componente",
  enviar_mensajes: "Enviar mensajes",
  adjuntar_archivos: "Adjuntar archivos",
  vincular_issue: "Vincular issue",
  editar_api_keys: "Editar API Keys",
  editar_smtp: "Editar SMTP",
  probar_email: "Probar email",
  usar_ia: "Usar IA (asistente)",
  ingestar: "Ingestar documentos",
  consultar: "Consultar / Buscar",
  invalidar: "Invalidar índice",
};

@ApiTags("Roles")
@Controller("admin/roles")
@Permissions("admin_roles:ver")
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("modules")
  getModules() {
    return MODULES.map((m) => ({
      ...m,
      permissions: Object.fromEntries(
        (MODULE_PERMISSIONS[m.module] || ["ver"]).map((p) => [p, PERMISSION_LABELS[p] || p])
      ),
    }));
  }

  @Get()
  async listRoles(@CurrentUser("organizationId") orgId: string) {
    return this.prisma.role.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    });
  }

  @Get(":id")
  async getRole(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    const role = await this.prisma.role.findFirst({ where: { id, organizationId: orgId } });
    if (!role) return { error: "Rol no encontrado" };

    const permissions = await this.prisma.rolePermission.findMany({
      where: { roleId: id },
    });

    // Build permission matrix per module, expanding wildcards
    const matrix = MODULES.map((m) => ({
      module: m.module,
      label: m.label,
      group: m.group,
      permissions: (MODULE_PERMISSIONS[m.module] || ["ver"]).map((perm) => ({
        permission: perm,
        granted: permissions.some((p) => {
          if (!p.granted) return false;
          if (p.module === "*") return true;
          if (p.permission === "*" && (p.module === m.module || m.module.startsWith(p.module + "_"))) return true;
          return p.module === m.module && p.permission === perm;
        }),
      })),
    }));

    return { ...role, matrix };
  }

  @Post()
  async createRole(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: { name: string; description?: string; permissions: Array<{ module: string; permission: string; granted: boolean }> },
  ) {
    const role = await this.prisma.role.create({
      data: { organizationId: orgId, name: dto.name, description: dto.description, isSystem: false },
    });

    for (const p of dto.permissions) {
      await this.prisma.rolePermission.create({
        data: { roleId: role.id, module: p.module, permission: p.permission, granted: p.granted },
      });
    }

    return role;
  }

  @Put(":id")
  @Patch(":id")
  async updateRole(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: { name?: string; description?: string; permissions?: Array<{ module: string; permission: string; granted: boolean }> },
  ) {
    const role = await this.prisma.role.findFirst({ where: { id, organizationId: orgId } });
    if (!role) return { error: "Rol no encontrado" };

    if (dto.name || dto.description !== undefined) {
      await this.prisma.role.update({
        where: { id },
        data: { name: dto.name, description: dto.description },
      });
    }

    if (dto.permissions) {
      await this.prisma.rolePermission.deleteMany({ where: { roleId: id } });
      for (const p of dto.permissions) {
        if (p.granted) {
          await this.prisma.rolePermission.create({
            data: { roleId: id, module: p.module, permission: p.permission, granted: true },
          });
        }
      }
    }

    return { ok: true };
  }

  @Delete(":id")
  async deleteRole(@Param("id") id: string, @CurrentUser("organizationId") orgId: string) {
    const role = await this.prisma.role.findFirst({ where: { id, organizationId: orgId } });
    if (!role) return { error: "Rol no encontrado" };
    if (role.isSystem) return { error: "No se puede eliminar un rol del sistema" };

    await this.prisma.rolePermission.deleteMany({ where: { roleId: id } });
    await this.prisma.role.delete({ where: { id } });
    return { ok: true };
  }
}
