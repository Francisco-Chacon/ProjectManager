import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

export const ROLES_KEY = "roles";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const userRoles: string[] = request.user?.roles || [];

    const hasRole = requiredRoles.some((role) =>
      userRoles.some((uRole) => uRole.toLowerCase().includes(role.toLowerCase())),
    );
    if (!hasRole) {
      throw new ForbiddenException(
        `Requiere uno de estos roles: ${requiredRoles.join(", ")}`,
      );
    }
    return true;
  }
}
