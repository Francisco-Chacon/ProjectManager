import { Injectable, UnauthorizedException, ForbiddenException, BadRequestException, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";
import { AuditService } from "../audit/audit.service";
import { PasswordValidator } from "./password-validator.service";
import * as crypto from "crypto";

const USE_SUPABASE = !!(process.env["SUPABASE_URL"] && process.env["SUPABASE_ANON_KEY"]);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly passwordValidator: PasswordValidator,
  ) {
    if (!process.env["JWT_SECRET"]) {
      this.logger.warn(
        "⚠ JWT_SECRET not set. Using dev fallback. This is INSECURE for production.",
      );
    }
  }

  async login(email: string, password: string) {
    if (USE_SUPABASE) {
      return this.loginWithSupabase(email, password);
    }
    return this.loginWithLocal(email, password);
  }

  private async loginWithSupabase(email: string, password: string) {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_ANON_KEY"]!,
    );
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new UnauthorizedException(error.message);

    const supabaseUser = data.user;
    if (!supabaseUser) throw new UnauthorizedException("User not found");

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      const defaultOrg = await this.prisma.organization.findFirst();
      user = await this.prisma.user.create({
        data: {
          email: supabaseUser.email!,
          name: supabaseUser.user_metadata["name"] ?? email,
          roles: ["desarrollador"],
          organizationId: defaultOrg?.id ?? "",
          avatarUrl: supabaseUser.user_metadata["avatar_url"] ?? null,
          settings: {},
        },
      });
    }

    if (user.tempPasswordExpiresAt && user.tempPasswordExpiresAt < new Date()) {
      throw new ForbiddenException("La contraseña temporal ha expirado. Contacte al administrador.");
    }

    const roles = user.roles as string[];
    const accessToken = this.signJwt({
      sub: user.id,
      email: user.email,
      roles,
      organizationId: user.organizationId,
      name: user.name,
      tokenVersion: user.tokenVersion,
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    });

    return {
      accessToken,
      mustChangePassword: user.mustChangePassword,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        roles: user.roles,
        organizationId: user.organizationId,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  private async loginWithLocal(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException("Credenciales inválidas");
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        "La cuenta no tiene contraseña local configurada. Contacte al administrador.",
      );
    }

    if (user.tempPasswordExpiresAt && user.tempPasswordExpiresAt < new Date()) {
      throw new ForbiddenException("La contraseña temporal ha expirado. Contacte al administrador.");
    }

    console.log("DEBUG login:", {email: user.email, hashLen: user.passwordHash?.length, roles: user.roles}); const valid = this.verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Credenciales inválidas");
    }

    const roles = user.roles as string[];
    const accessToken = this.signJwt({
      sub: user.id,
      email: user.email,
      roles,
      organizationId: user.organizationId,
      name: user.name,
      tokenVersion: user.tokenVersion,
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    });

    return {
      accessToken,
      mustChangePassword: user.mustChangePassword,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        roles: user.roles,
        organizationId: user.organizationId,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  async changePassword(
    userId: string,
    organizationId: string,
    currentPassword: string,
    newPassword: string,
    ipAddress?: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException("Usuario no encontrado");

    if (user.passwordHash) {
      const valid = this.verifyPassword(currentPassword, user.passwordHash);
      if (!valid) throw new UnauthorizedException("Contraseña actual incorrecta");
    }

    const policy = await this.passwordValidator.getPolicy(user.organizationId);
    const validationError = this.passwordValidator.validate(newPassword, policy);
    if (validationError) {
      throw new BadRequestException(validationError);
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(newPassword, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
        tempPasswordExpiresAt: null,
      },
    });

    await this.audit.log({
      orgId: organizationId,
      action: "user.password_changed",
      resourceType: "user",
      resourceId: userId,
      userId,
      ipAddress,
      metadata: { source: "change_password" },
    });
  }

  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const computed = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hash));
  }

  signJwt(payload: Record<string, unknown>): string {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    );
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const secret = process.env["JWT_SECRET"] || this.getDevSecret();
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${header}.${body}`)
      .digest("base64url");
    return `${header}.${body}.${signature}`;
  }

  verifyJwt(token: string): Record<string, unknown> | null {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) return null;
      const header = parts[0]!;
      const body = parts[1]!;
      const signature = parts[2]!;
      const secret = process.env["JWT_SECRET"] || this.getDevSecret();
      const expected = crypto
        .createHmac("sha256", secret)
        .update(`${header}.${body}`)
        .digest("base64url");
      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
      return JSON.parse(Buffer.from(body, "base64url").toString());
    } catch {
      return null;
    }
  }

  async verifyJwtWithTokenVersion(token: string): Promise<Record<string, unknown> | null> {
    const payload = this.verifyJwt(token);
    if (!payload) return null;

    const userId = payload.sub as string | undefined;
    if (!userId) return null;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { tokenVersion: true },
    });
    if (!user) return null;

    const tokenVersion = payload.tokenVersion as number | undefined;
    if (tokenVersion === undefined || tokenVersion < user.tokenVersion) {
      return null;
    }

    return payload;
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    const roleNames = user.roles as string[];
    const permissions = await this.resolvePermissions(user.organizationId, roleNames);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      roles: roleNames,
      permissions,
      settings: user.settings,
      organizationId: user.organizationId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async resolvePermissions(orgId: string, roleNames: string[]): Promise<string[]> {
    const roles = await this.prisma.role.findMany({
      where: { organizationId: orgId, name: { in: roleNames } },
      include: { permissions: { where: { module: "*", permission: "*", granted: true } } },
    });

    // Si algún rol tiene *:*, tiene acceso total
    if (roles.some((r) => r.permissions.length > 0)) return ["*:*"];

    if (roles.length === 0) return [];

    const roleIds = roles.map((r) => r.id);
    const perms = await this.prisma.rolePermission.findMany({
      where: { roleId: { in: roleIds }, granted: true },
    });

    return perms.map((p) => `${p.module}:${p.permission}`);
  }

  private getDevSecret(): string {
    if (process.env["NODE_ENV"] === "production") {
      throw new Error("JWT_SECRET no configurado en producción");
    }
    return "inverai-dev-secret-change-me";
  }

  async forgotPassword(email: string): Promise<{ success: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      this.logger.warn(`Password reset requested for unknown email: ${email}`);
      return { success: true };
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken,
        resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    this.logger.log(`Reset token generated for user ${user.id}`);

    return { success: true };
  }

  getResetToken(email: string): Promise<{ token: string } | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { resetToken: true, resetTokenExpiresAt: true },
    }).then(user => {
      if (!user?.resetToken || !user?.resetTokenExpiresAt) return null;
      if (user.resetTokenExpiresAt < new Date()) return null;
      return { token: user.resetToken };
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean }> {
    const user = await this.prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!user) {
      throw new UnauthorizedException("Token inválido o expirado. Solicitá un nuevo enlace.");
    }

    const policy = await this.passwordValidator.getPolicy(user.organizationId);
    const validationError = this.passwordValidator.validate(newPassword, policy);
    if (validationError) {
      throw new BadRequestException(validationError);
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(newPassword, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
        resetToken: null,
        resetTokenExpiresAt: null,
        tempPasswordExpiresAt: null,
      },
    });

    await this.audit.log({
      orgId: user.organizationId,
      action: "user.password_reset",
      resourceType: "user",
      resourceId: user.id,
      userId: user.id,
      metadata: { source: "forgot_password" },
    });

    this.logger.log(`Password reset completed for user ${user.id}`);
    return { success: true };
  }
}
