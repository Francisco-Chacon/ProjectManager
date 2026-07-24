import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

export const PERMISSION_KEY = "permission";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredPermission) return true;

    const request = context.switchToHttp().getRequest();
    const userRoles: string[] = request.user?.roles || [];

    if (userRoles.includes("Administrador") || userRoles.includes("Root")) return true;

    if (request.user?.permissions?.includes(requiredPermission)) return true;

    throw new ForbiddenException(`No tenés permiso: ${requiredPermission}`);
  }
}
