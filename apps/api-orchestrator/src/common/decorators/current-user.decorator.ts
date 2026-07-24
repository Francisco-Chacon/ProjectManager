import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    if (!request.user) {
      throw new Error("No authenticated user in request. AuthGuard is required for this route.");
    }
    if (data) return request.user[data];
    return request.user;
  },
);
