import { SetMetadata } from "@nestjs/common";

export const PERMISSION_KEY = "permission";
export const Permission = (perm: string) => SetMetadata(PERMISSION_KEY, perm);
