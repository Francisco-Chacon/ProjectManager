import { Test, TestingModule } from "@nestjs/testing";
import { SettingsService } from "./settings.service";
import { PrismaService } from "../../common/database/prisma.service";
import { CryptoService } from "../../common/crypto.service";

process.env["ENCRYPTION_KEY"] = "abc123def456abc789def012abc34567deadbeefcafebabedeadbeefcafebabe";

const ORG = "org-test-001";

function mockPrisma() {
  const settings: any[] = [];

  return {
    systemSetting: {
      findMany: jest.fn(({ where }: any) => {
        let results = [...settings];
        if (where?.organizationId) results = results.filter((s) => s.organizationId === where.organizationId);
        if (where?.group) results = results.filter((s) => s.group === where.group);
        results.sort((a, b) => a.group.localeCompare(b.group));
        return results;
      }),
      findUnique: jest.fn(({ where }: any) => {
        return settings.find((s) =>
          s.organizationId === where.organizationId_group_key.organizationId &&
          s.group === where.organizationId_group_key.group &&
          s.key === where.organizationId_group_key.key
        ) ?? null;
      }),
      upsert: jest.fn(({ where, update, create }: any) => {
        const idx = settings.findIndex((s) =>
          s.organizationId === where.organizationId_group_key.organizationId &&
          s.group === where.organizationId_group_key.group &&
          s.key === where.organizationId_group_key.key
        );
        if (idx >= 0) {
          settings[idx] = { ...settings[idx], ...update };
          return settings[idx];
        }
        const record = { id: `setting-${settings.length + 1}`, ...create };
        settings.push(record);
        return record;
      }),
    },
    $disconnect: jest.fn(),
  };
}

describe("SettingsService (real)", () => {
  let service: SettingsService;
  let prisma: ReturnType<typeof mockPrisma>;
  let cryptoService: CryptoService;

  beforeEach(async () => {
    prisma = mockPrisma();
    cryptoService = new CryptoService();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        { provide: PrismaService, useValue: prisma },
        { provide: CryptoService, useValue: cryptoService },
      ],
    }).compile();
    service = module.get(SettingsService);
  });

  describe("getRawValue", () => {
    it("should return plain value for non-sensitive settings", async () => {
      prisma.systemSetting.upsert({
        where: { organizationId_group_key: { organizationId: ORG, group: "email", key: "host" } },
        update: {},
        create: { organizationId: ORG, group: "email", key: "host", value: "smtp.example.com", type: "string", isSensitive: false },
      });
      const value = await service.getRawValue(ORG, "email", "host");
      expect(value).toBe("smtp.example.com");
    });

    it("should decrypt sensitive values", async () => {
      const encrypted = cryptoService.encrypt("super-secret-key");
      prisma.systemSetting.upsert({
        where: { organizationId_group_key: { organizationId: ORG, group: "api_keys", key: "secret" } },
        update: {},
        create: { organizationId: ORG, group: "api_keys", key: "secret", value: "••••••••", encryptedValue: encrypted, type: "string", isSensitive: true },
      });
      const value = await service.getRawValue(ORG, "api_keys", "secret");
      expect(value).toBe("super-secret-key");
    });
  });

  describe("getAll", () => {
    it("should mask sensitive values", async () => {
      await service.updateGroup(ORG, "api_keys", { secret: "my-api-key" });
      const all = await service.getAll(ORG);
      for (const s of all) {
        if (s.isSensitive) expect(s.value).toBe("••••••••");
      }
    });

    it("should filter by group", async () => {
      await service.updateGroup(ORG, "email", { host: "smtp.test.com" });
      await service.updateGroup(ORG, "api_keys", { secret: "key123" });
      const emailSettings = await service.getAll(ORG, "email");
      expect(emailSettings.every((s: any) => s.group === "email")).toBe(true);
    });
  });

  describe("updateGroup", () => {
    it("should create new settings", async () => {
      const results = await service.updateGroup(ORG, "test", { foo: "bar" });
      expect(results.length).toBe(1);
      expect(results[0]!.key).toBe("foo");
    });

    it("should skip masked values (••••)", async () => {
      await service.updateGroup(ORG, "test", { keep: "original" });
      await service.updateGroup(ORG, "test", { keep: "••••••••" });
      const value = await service.getRawValue(ORG, "test", "keep");
      expect(value).toBe("original");
    });
  });

  describe("seedDefaults", () => {
    it("should create default settings", async () => {
      await service.seedDefaults(ORG);
      const all = await service.getAll(ORG);
      expect(all.length).toBeGreaterThanOrEqual(12);
    });
  });
});
