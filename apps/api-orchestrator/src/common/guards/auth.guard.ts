import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, Inject, forwardRef } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "../../modules/auth/auth.service";
import { PrismaService } from "../database/prisma.service";

export const IS_PUBLIC_KEY = "isPublic";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(forwardRef(() => AuthService)) private readonly authService: AuthService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    let auth = request.headers["authorization"];
    let token = "";

    if (auth && auth.startsWith("Bearer ")) {
      token = auth.slice(7);
    } else if (request.headers.cookie) {
      const match = request.headers.cookie.match(/inverai_token=([^;]+)/);
      if (match) token = match[1];
    }

    if (!token) {
      throw new UnauthorizedException("Token requerido");
    }
    const payload = await this.authService.verifyJwtWithTokenVersion(token);
    if (!payload) {
      throw new UnauthorizedException("Token inválido, expirado o sesión invalidada");
    }

    if (payload.exp && typeof payload.exp === "number" && payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException("Token expirado");
    }

    request.user = { ...payload, id: payload.sub };
    if (payload.organizationId) {
      this.prisma.setOrgContext(payload.organizationId as string).catch(() => {});
    }
    const roleNames: string[] = (payload.roles as string[]) ?? [];
    if (roleNames.length > 0 && payload.organizationId) {
      request.user.permissions = await this.authService.resolvePermissions(
        payload.organizationId as string,
        roleNames,
      );
    } else {
      request.user.permissions = [];
    }
    return true;
  }
}
