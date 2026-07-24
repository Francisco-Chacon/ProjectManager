import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import crypto from "crypto";
import { AppModule } from "../../src/app.module";
import { PrismaService } from "../../src/common/database/prisma.service";
import { AuthService } from "../../src/modules/auth/auth.service";

describe("HTTP Security — Auth & Authorization", () => {
  let app: INestApplication;

  const mockPrisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: "user-1", email: "test@test.com", roles: ["desarrollador"], organizationId: "org-1" }),
    },
    role: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    rolePermission: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    organization: {
      findFirst: jest.fn().mockResolvedValue({ id: "org-1" }),
    },
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  const mockAuthService = {
    login: jest.fn().mockResolvedValue({
      accessToken: "test.token.sig",
      user: { id: "user-1", email: "test@test.com", name: "Test", roles: ["Cliente"], organizationId: "org-1" },
    }),
    verifyJwt: jest.fn().mockImplementation((token: string) => {
      try {
        const body = Buffer.from(token.split(".")[1]!, "base64url").toString();
        return JSON.parse(body);
      } catch { return null; }
    }),
    signJwt: jest.fn().mockReturnValue("test.token.sig"),
    getMe: jest.fn().mockResolvedValue({ id: "user-1", email: "test@test.com", roles: ["Cliente"], name: "Test", organizationId: "org-1" }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(AuthService)
      .useValue(mockAuthService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("Authentication (401)", () => {
    const protectedEndpoints: [string, string][] = [
      ["GET", "/api/v1/conversations"],
      ["GET", "/api/v1/requirements"],
      ["GET", "/api/v1/tasks"],
      ["POST", "/api/v1/tasks"],
      ["GET", "/api/v1/admin/users"],
      ["GET", "/api/v1/admin/providers"],
      ["GET", "/api/v1/budgets"],
      ["GET", "/api/v1/skills"],
      ["GET", "/api/v1/audit"],
      ["GET", "/api/v1/memory"],
      ["GET", "/api/v1/auth/me"],
    ];

    protectedEndpoints.forEach(([method, url]) => {
      it(`${method} ${url} should return 401 without token`, async () => {
        const req = (request(app.getHttpServer()) as any)[method.toLowerCase()](url);
        await req.expect(401);
      });
    });

    it("should return 401 with invalid token format", async () => {
      await request(app.getHttpServer())
        .get("/api/v1/auth/me")
        .set("Authorization", "Bearer invalid.token.here")
        .expect(401);
    });

    it("should return 401 with expired token", async () => {
      const expiredToken = "eyJhbGciOiJIUzI1NiJ9." +
        Buffer.from(JSON.stringify({ email: "test@test.com", exp: 1000 })).toString("base64url") +
        ".invalidsig";
      await request(app.getHttpServer())
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${expiredToken}`)
        .expect(401);
    });
  });

  describe("Public endpoints (200)", () => {
    it("GET /api/v1/health should return 200", async () => {
      await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    });

    it("POST /api/v1/auth/login should return 200 without token (public endpoint)", async () => {
      const res = await request(app.getHttpServer())
        .post("/api/v1/auth/login")
        .send({ email: "login@test.com", password: "password123" });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
    });
  });

  describe("Authorization (403)", () => {
    const adminEndpoints: [string, string][] = [
      ["GET", "/api/v1/admin/users"],
      ["GET", "/api/v1/admin/providers"],
      ["GET", "/api/v1/admin/budgets"],
    ];

    adminEndpoints.forEach(([method, url]) => {
      it(`${method} ${url} should return 403 without Admin role`, async () => {
        const clientToken = signTestToken({
          email: "test@test.com",
          roles: ["Cliente"],
          exp: Math.floor(Date.now() / 1000) + 3600,
        });
        const req = (request(app.getHttpServer()) as any)[method.toLowerCase()](url)
          .set("Authorization", `Bearer ${clientToken}`);
        await req.expect(403);
      });
    });
  });
});

function signTestToken(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const secret = process.env["JWT_SECRET"] || "inverai-dev-secret-change-me";
  const signature = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}
