import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/database/prisma.service";

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumber: boolean;
  requireSpecial: boolean;
}

export const DEFAULT_POLICY: PasswordPolicy = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSpecial: true,
};

@Injectable()
export class PasswordValidator {
  constructor(private readonly prisma: PrismaService) {}

  async getPolicy(orgId?: string): Promise<PasswordPolicy> {
    if (!orgId) return DEFAULT_POLICY;

    const getVal = async (key: string): Promise<string | null> => {
      const s = await this.prisma.systemSetting.findUnique({
        where: { organizationId_group_key: { organizationId: orgId, group: "password_policy", key } },
      });
      return s?.value ?? null;
    };

    return {
      minLength: parseInt((await getVal("min_length")) ?? String(DEFAULT_POLICY.minLength), 10),
      requireUppercase: (await getVal("require_uppercase")) !== "false",
      requireLowercase: (await getVal("require_lowercase")) !== "false",
      requireNumber: (await getVal("require_number")) !== "false",
      requireSpecial: (await getVal("require_special")) !== "false",
    };
  }

  validate(password: string, policy: PasswordPolicy): string | null {
    if (password.length < policy.minLength) {
      return `La contraseña debe tener al menos ${policy.minLength} caracteres`;
    }
    if (policy.requireUppercase && !/[A-Z]/.test(password)) {
      return "La contraseña debe contener al menos una mayúscula";
    }
    if (policy.requireLowercase && !/[a-z]/.test(password)) {
      return "La contraseña debe contener al menos una minúscula";
    }
    if (policy.requireNumber && !/[0-9]/.test(password)) {
      return "La contraseña debe contener al menos un número";
    }
    if (policy.requireSpecial && !/[^A-Za-z0-9]/.test(password)) {
      return "La contraseña debe contener al menos un carácter especial";
    }
    return null;
  }
}
