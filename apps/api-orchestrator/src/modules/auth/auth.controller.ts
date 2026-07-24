import { Controller, Post, Get, Body, Headers, HttpCode, UnauthorizedException, ForbiddenException, Logger } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import escapeHtml from "escape-html";
import { AuthService } from "./auth.service";
import { PrismaService } from "../../common/database/prisma.service";
import { MailService } from "../users/mail.service";
import { LoginDto } from "./dto/login.dto";
import { Public } from "../../common/decorators/public.decorator";

@ApiTags("Auth")
@Controller("auth")
@Throttle({ short: { limit: 5, ttl: 60000 } })
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  @Post("login")
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: "Login with email and password" })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post("change-password")
  @Throttle({ short: { limit: 3, ttl: 60000 }, medium: { limit: 10, ttl: 300000 } })
  @HttpCode(200)
  @ApiOperation({ summary: "Change password after first login or voluntary" })
  async changePassword(
    @Body() body: { currentPassword: string; newPassword: string },
    @Headers("authorization") auth?: string,
    @Headers("x-forwarded-for") forwardedFor?: string,
  ) {
    const userId = await this.extractUserId(auth);
    const payload = this.authService.verifyJwt(auth?.slice(7) ?? "");
    const orgId = (payload?.organizationId as string) ?? "";

    const ipAddress = forwardedFor?.split(",")[0]?.trim() ?? undefined;

    await this.authService.changePassword(userId, orgId, body.currentPassword, body.newPassword, ipAddress);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, organizationId: true, name: true },
    });

    if (user) {
      const frontendUrl = process.env["FRONTEND_URL"] ?? "http://localhost:3000";
      const safeName = escapeHtml(user.name ?? user.email);
      const html = `
        <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #2563eb, #7c3aed); padding: 32px; text-align: center; border-radius: 12px 12px 0 0;">
            <h1 style="color: #fff; margin: 0; font-size: 24px;">InverAI</h1>
          </div>
          <div style="background: #fff; padding: 32px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
            <h2 style="color: #111; margin: 0 0 16px;">Contraseña actualizada</h2>
            <p style="color: #374151; line-height: 1.6;">Hola <strong>${safeName}</strong>,</p>
            <p style="color: #374151; line-height: 1.6;">Tu contraseña en <strong>InverAI</strong> ha sido cambiada exitosamente.</p>
            <p style="color: #6b7280; font-size: 13px;">Si no realizaste este cambio, contactá al administrador de inmediato.</p>
            <div style="text-align: center; margin: 24px 0;">
              <a href="${frontendUrl}/login" style="display: inline-block; background: #2563eb; color: #fff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600;">Ir a InverAI</a>
            </div>
          </div>
        </div>
      `;
      await this.mailService.sendHtml(user.organizationId, user.email, "InverAI — Contraseña actualizada", html).catch(() => {});
    }

    return { message: "Contraseña actualizada correctamente" };
  }

  @Get("me")
  @ApiOperation({ summary: "Get current user info from JWT" })
  async getMe(@Headers("authorization") auth?: string) {
    const userId = await this.extractUserId(auth);

    const payload = this.authService.verifyJwt(auth?.slice(7) ?? "");
    const tokenVersion = payload?.tokenVersion as number | undefined;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { mustChangePassword: true, tokenVersion: true },
    });

    if (tokenVersion !== undefined && user && tokenVersion < user.tokenVersion) {
      throw new UnauthorizedException("Sesión expirada. Iniciá sesión nuevamente.");
    }

    const me = await this.authService.getMe(userId);
    return { ...me, mustChangePassword: user?.mustChangePassword ?? false };
  }

  private async extractUserId(auth?: string): Promise<string> {
    if (!auth || !auth.startsWith("Bearer ")) {
      throw new UnauthorizedException("Token requerido");
    }

    const token = auth.slice(7);
    let payload = await this.authService.verifyJwtWithTokenVersion(token);
    if (!payload) {
      payload = this.authService.verifyJwt(token);
    }

    if (!payload) {
      throw new UnauthorizedException("Token inválido, expirado o sesión invalidada");
    }

    if (payload.exp && typeof payload.exp === "number" && payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException("Token expirado");
    }

    const sub = payload.sub as string | undefined;
    if (!sub) throw new UnauthorizedException("Token inválido");

    return sub;
  }
}
