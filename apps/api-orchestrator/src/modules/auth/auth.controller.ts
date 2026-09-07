import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Req,
  Res,
  HttpCode,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import escapeHtml from 'escape-html';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/database/prisma.service';
import { MailService } from '../users/mail.service';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Auth')
@Controller('auth')
@Throttle({ short: { limit: 5, ttl: 60000 } })
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Login with email and password' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto.email, dto.password);
    // Emitir cookie HttpOnly para que el token nunca sea accesible
    // desde JavaScript del cliente (mitiga XSS).
    if (result.accessToken) {
      const isProduction = process.env['NODE_ENV'] === 'production';
      // Calcular maxAge desde el exp del JWT (fallback: 24 h)
      try {
        const payloadB64 = result.accessToken.split('.')[1];
        const payload = payloadB64
          ? JSON.parse(Buffer.from(payloadB64, 'base64').toString())
          : null;
        const maxAge = payload?.exp
          ? (payload.exp - Math.floor(Date.now() / 1000)) * 1000
          : 86400000;
        res.cookie('inverai_token', result.accessToken, {
          httpOnly: true,
          secure: isProduction,
          sameSite: 'lax',
          maxAge,
          path: '/',
        });
      } catch {
        res.cookie('inverai_token', result.accessToken, {
          httpOnly: true,
          secure: isProduction,
          sameSite: 'lax',
          maxAge: 86400000,
          path: '/',
        });
      }
    }
    return result;
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Clear session cookie' })
  async logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('inverai_token', { path: '/' });
    return { message: 'Sesión cerrada correctamente' };
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(200)
  @Throttle({ short: { limit: 3, ttl: 60000 }, medium: { limit: 10, ttl: 300000 } })
  @ApiOperation({ summary: 'Request password reset email' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto.email);
    if (!result.success) return { message: 'Si el correo existe, recibirás un enlace.' };

    const tokenData = await this.authService.getResetToken(dto.email);
    if (!tokenData) return { message: 'Si el correo existe, recibirás un enlace.' };

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { organizationId: true },
    });

    const frontendUrl = process.env['FRONTEND_URL'] ?? process.env['WEB_URL'] ?? '';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(tokenData.token)}`;
    const safeEmail = escapeHtml(dto.email);

    const html = `
      <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #2563eb, #7c3aed); padding: 32px; text-align: center; border-radius: 12px 12px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 24px;">InverAI</h1>
        </div>
        <div style="background: #fff; padding: 32px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
          <h2 style="color: #111; margin: 0 0 16px;">Restablecer contraseña</h2>
          <p style="color: #374151; line-height: 1.6;">Recibimos una solicitud para restablecer la contraseña de tu cuenta <strong>${safeEmail}</strong>.</p>
          <p style="color: #374151; line-height: 1.6;">Hacé clic en el botón de abajo para crear una nueva contraseña. Este enlace expira en <strong>30 minutos</strong>.</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #fff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600;">Restablecer contraseña</a>
          </div>
          <p style="color: #6b7280; font-size: 13px;">Si no solicitaste este cambio, ignorá este mensaje. Tu contraseña actual seguirá funcionando.</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
          <p style="color: #9ca3af; font-size: 12px;">Si el botón no funciona, copiá y pegá este enlace en tu navegador:<br/><a href="${resetUrl}" style="color: #2563eb; word-break: break-all;">${resetUrl}</a></p>
        </div>
      </div>
    `;

    await this.mailService
      .sendHtml(user?.organizationId ?? '', dto.email, 'InverAI — Restablecer contraseña', html)
      .catch((err) => {
        this.logger.error(
          'Failed to send reset email',
          err instanceof Error ? err.message : String(err),
        );
      });

    return { message: 'Si el correo existe, recibirás un enlace para restablecer tu contraseña.' };
  }

  @Post('reset-password')
  @Public()
  @HttpCode(200)
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Reset password with token from email' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);
    return { message: 'Contraseña actualizada correctamente. Ya podés iniciar sesión.' };
  }

  @Post('change-password')
  @Throttle({ short: { limit: 3, ttl: 60000 }, medium: { limit: 10, ttl: 300000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Change password after first login or voluntary' })
  async changePassword(
    @Req() request: Request,
    @Body() body: { currentPassword: string; newPassword: string },
    @Headers('authorization') auth?: string,
    @Headers('x-forwarded-for') forwardedFor?: string,
  ) {
    const cookieHeader = request.headers.cookie;
    const userId = await this.extractUserId(auth, cookieHeader);
    const token = auth?.startsWith('Bearer ')
      ? auth.slice(7)
      : this.extractTokenFromCookie(cookieHeader);
    const payload = this.authService.verifyJwt(token ?? '');
    const orgId = (payload?.organizationId as string) ?? '';

    const ipAddress = forwardedFor?.split(',')[0]?.trim() ?? undefined;

    await this.authService.changePassword(
      userId,
      orgId,
      body.currentPassword,
      body.newPassword,
      ipAddress,
    );

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, organizationId: true, name: true },
    });

    if (user) {
      const frontendUrl = process.env['FRONTEND_URL'] ?? process.env['WEB_URL'] ?? '';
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
      await this.mailService
        .sendHtml(user.organizationId, user.email, 'InverAI — Contraseña actualizada', html)
        .catch(() => {});
    }

    return { message: 'Contraseña actualizada correctamente' };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user info from JWT' })
  async getMe(@Req() request: Request, @Headers('authorization') auth?: string) {
    const cookieHeader = request.headers.cookie;
    const userId = await this.extractUserId(auth, cookieHeader);

    const token = auth?.startsWith('Bearer ')
      ? auth.slice(7)
      : this.extractTokenFromCookie(cookieHeader);
    const payload = this.authService.verifyJwt(token ?? '');
    const tokenVersion = payload?.tokenVersion as number | undefined;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { mustChangePassword: true, tokenVersion: true },
    });

    if (tokenVersion !== undefined && user && tokenVersion < user.tokenVersion) {
      throw new UnauthorizedException('Sesión expirada. Iniciá sesión nuevamente.');
    }

    const me = await this.authService.getMe(userId);
    return { ...me, mustChangePassword: user?.mustChangePassword ?? false };
  }

  private extractTokenFromCookie(cookieHeader?: string): string | null {
    if (!cookieHeader) return null;
    const match = cookieHeader.match(/inverai_token=([^;]+)/);
    return match?.[1] ?? null;
  }

  private async extractUserId(auth?: string, cookieHeader?: string): Promise<string> {
    let token = '';
    if (auth?.startsWith('Bearer ')) {
      token = auth.slice(7);
    } else {
      const cookieToken = this.extractTokenFromCookie(cookieHeader);
      if (cookieToken) {
        token = cookieToken;
      } else {
        throw new UnauthorizedException('Token requerido');
      }
    }
    let payload = await this.authService.verifyJwtWithTokenVersion(token);
    if (!payload) {
      payload = this.authService.verifyJwt(token);
    }

    if (!payload) {
      throw new UnauthorizedException('Token inválido, expirado o sesión invalidada');
    }

    if (
      payload.exp &&
      typeof payload.exp === 'number' &&
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      throw new UnauthorizedException('Token expirado');
    }

    const sub = payload.sub as string | undefined;
    if (!sub) throw new UnauthorizedException('Token inválido');

    return sub;
  }
}
