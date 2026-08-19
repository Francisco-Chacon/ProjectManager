import { Controller, Post, Patch, Delete, Body, Param, HttpCode, HttpStatus, Logger, Headers, HttpException } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import escapeHtml from "escape-html";
import { PrismaService } from "../../common/database/prisma.service";
import { MailService } from "./mail.service";
import { AuditService } from "../audit/audit.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Permissions } from "../../common/decorators/permissions.decorator";
import * as crypto from "node:crypto";
import type { Prisma } from "@prisma/client";

@ApiTags("Users")
@Controller("users")
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly audit: AuditService,
  ) {}

  @Post("invite")
  @Permissions("admin_users:ver")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Invite a new user by email" })
  async invite(
    @Body() body: { email: string; name?: string; role: string; organizationId?: string },
    @CurrentUser() currentUser: Record<string, unknown>,
    @Headers("x-forwarded-for") forwardedFor?: string,
  ) {
    const userOrgId = currentUser["organizationId"] as string;
    const userPermissions = (currentUser["permissions"] as string[]) || [];
    const hasAllAccess = userPermissions.includes("*:*");
    const orgId = hasAllAccess && body.organizationId
      ? body.organizationId
      : userOrgId;
    const invitedById = currentUser["sub"] as string;

    const existing = await this.prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return { message: "El usuario ya existe", userId: existing.id };
    }

    const tempPassword = crypto.randomBytes(4).toString("hex");
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(tempPassword, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    const tempExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await this.prisma.user.create({
      data: {
        organizationId: orgId,
        email: body.email,
        name: body.name ?? body.email.split("@")[0] ?? body.email,
        passwordHash,
        mustChangePassword: true,
        tempPasswordExpiresAt: tempExpiry,
        roles: [body.role] as unknown as Prisma.InputJsonValue,
        settings: {},
      },
    });

    await this.audit.log({
      orgId,
      action: "user.invited",
      resourceType: "user",
      resourceId: user.id,
      userId: invitedById,
      ipAddress: forwardedFor?.split(",")[0]?.trim(),
      newValue: { email: body.email, role: body.role },
      metadata: { tempPasswordExpiresAt: tempExpiry.toISOString() },
    });

    const frontendUrl = process.env["FRONTEND_URL"] ?? process.env["WEB_URL"] ?? "";
    const safeName = escapeHtml(user.name);
    const safeEmail = escapeHtml(body.email);

    const html = `
      <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #2563eb, #7c3aed); padding: 32px; text-align: center; border-radius: 12px 12px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 24px;">InverAI</h1>
          <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0;">Plataforma de desarrollo asistido por IA</p>
        </div>
        <div style="background: #fff; padding: 32px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
          <h2 style="color: #111; margin: 0 0 16px;">Has sido invitado</h2>
          <p style="color: #374151; line-height: 1.6;">Hola <strong>${safeName}</strong>,</p>
          <p style="color: #374151; line-height: 1.6;">Te han invitado a la plataforma <strong>InverAI</strong>. Usá estas credenciales para acceder:</p>
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 0 0 8px;"><strong>Usuario:</strong> <span style="font-family: monospace;">${safeEmail}</span></p>
            <p style="margin: 0;"><strong>Contraseña temporal:</strong> <span style="font-family: monospace; font-size: 18px; letter-spacing: 2px; color: #7c3aed;">${tempPassword}</span></p>
          </div>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${frontendUrl}/login" style="display: inline-block; background: #2563eb; color: #fff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600;">Ir a InverAI</a>
          </div>
          <p style="color: #dc2626; font-size: 13px; font-weight: 600;">⚠ Esta contraseña expira el ${tempExpiry.toLocaleDateString("es-AR")} a las ${tempExpiry.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}.</p>
          <p style="color: #6b7280; font-size: 13px;">Por seguridad, al iniciar sesión se te pedirá cambiar la contraseña.</p>
        </div>
      </div>
    `;

    await this.mailService.sendHtml(orgId, body.email, "InverAI — Has sido invitado", html).catch((err) => {
      this.logger.error(`Failed to send invitation email to ${body.email}: ${err}`);
    });

    this.logger.log(`User invited: ${body.email} (role: ${body.role})`);

    return {
      message: "Invitación enviada",
      userId: user.id,
      email: body.email,
    };
  }

  @Patch("me")
  @HttpCode(200)
  @ApiOperation({ summary: "Update current user profile" })
  async updateMe(
    @CurrentUser("id") userId: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { name?: string; settings?: Record<string, unknown> },
  ) {
    const data: Record<string, unknown> = { updatedAt: new Date() };
    if (body.name !== undefined) data["name"] = body.name;
    if (body.settings !== undefined) data["settings"] = body.settings;

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
    });

    return { id: user.id, name: user.name, email: user.email, settings: user.settings };
  }

  @Patch(":id")
  @Permissions("admin_users:ver")
  @ApiOperation({ summary: "Update user name and roles" })
  async update(
    @Param("id") id: string,
    @Body() body: { name?: string; roles?: string[] },
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const userId = currentUser["sub"] as string;
    const data: Record<string, unknown> = {};
    if (body.name) data["name"] = body.name;
    if (body.roles) data["roles"] = body.roles as unknown as Prisma.InputJsonValue;

    const user = await this.prisma.user.updateMany({
      where: { id, organizationId: orgId },
      data,
    });

    if (user.count > 0) {
      await this.audit.log({
        orgId,
        action: "user.updated",
        resourceType: "user",
        resourceId: id,
        userId,
        newValue: body,
      });
    }

    return { updated: user.count > 0 };
  }

  @Delete(":id")
  @Permissions("admin_users:ver")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a user" })
  async delete(
    @Param("id") id: string,
    @CurrentUser() currentUser: Record<string, unknown>,
  ) {
    const orgId = currentUser["organizationId"] as string;
    const currentUserId = currentUser["sub"] as string;

    if (id === currentUserId) {
      throw new HttpException("No podés eliminarte a vos mismo", HttpStatus.CONFLICT);
    }

    const user = await this.prisma.user.findFirst({ where: { id, organizationId: orgId } });
    if (!user) {
      throw new HttpException("Usuario no encontrado", HttpStatus.NOT_FOUND);
    }

    const convIds = (await this.prisma.conversation.findMany({
      where: { userId: id },
      select: { id: true },
    })).map(c => c.id);

    if (convIds.length > 0) {
      const msgIds = (await this.prisma.message.findMany({
        where: { conversationId: { in: convIds } },
        select: { id: true },
      })).map(m => m.id);

      if (msgIds.length > 0) {
        await this.prisma.attachment.deleteMany({ where: { messageId: { in: msgIds } } });
      }
      await this.prisma.message.deleteMany({ where: { conversationId: { in: convIds } } });
      await this.prisma.requirement.deleteMany({ where: { conversationId: { in: convIds } } });
      await this.prisma.conversation.deleteMany({ where: { id: { in: convIds } } });
    }

    await this.prisma.userProviderKey.deleteMany({ where: { userId: id } });
    await this.prisma.providerBlock.deleteMany({ where: { userId: id } });
    await this.prisma.userRepository.deleteMany({ where: { userId: id } });
    await this.prisma.membership.deleteMany({ where: { userId: id } });

    await this.audit.log({
      orgId,
      action: "user.deleted",
      resourceType: "user",
      resourceId: id,
      userId: currentUserId,
    });

    await this.prisma.user.deleteMany({ where: { id, organizationId: orgId } });
  }
}
