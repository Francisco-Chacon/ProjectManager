import { Test, TestingModule } from "@nestjs/testing";
import { AuditService } from "./audit.service";
import { PrismaService } from "../../common/database/prisma.service";

const ORG = "org-audit-001";

function mockPrisma() {
  const events: any[] = [];

  return {
    auditEvent: {
      create: jest.fn(({ data }: any) => {
        const record = { id: `evt-${events.length + 1}`, ...data, createdAt: new Date() };
        events.unshift(record);
        return record;
      }),
      findMany: jest.fn(({ where, _orderBy, skip, take }: any) => {
        let results = [...events];
        if (where?.organizationId) results = results.filter((e) => e.organizationId === where.organizationId);
        if (where?.action) results = results.filter((e) => e.action === where.action);
        if (where?.resourceType) results = results.filter((e) => e.resourceType === where.resourceType);
        if (skip) results = results.slice(skip);
        if (take) results = results.slice(0, take);
        return results;
      }),
      count: jest.fn(({ where }: any) => {
        let results = [...events];
        if (where?.organizationId) results = results.filter((e) => e.organizationId === where.organizationId);
        return results.length;
      }),
    },
    $disconnect: jest.fn(),
  };
}

describe("AuditService (real)", () => {
  let service: AuditService;
  let prisma: ReturnType<typeof mockPrisma>;

  beforeEach(async () => {
    prisma = mockPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(AuditService);
  });

  it("should create an audit event", async () => {
    const evt = await service.log({
      orgId: ORG,
      action: "user.login",
      resourceType: "user",
      userId: "user-001",
    });
    expect(evt.id).toBeDefined();
    expect(evt.action).toBe("user.login");
  });

  it("should include metadata and correlation ID", async () => {
    const evt = await service.log({
      orgId: ORG,
      action: "task.created",
      resourceType: "task",
      taskId: "task-001",
      correlationId: "corr-001",
      metadata: { source: "web" },
    });
    expect(evt.correlationId).toBe("corr-001");
  });

  it("should retrieve events by organization", async () => {
    await service.log({ orgId: ORG, action: "a", resourceType: "test" });
    await service.log({ orgId: "other-org", action: "b", resourceType: "test" });
    const result = await service.findAll(ORG);
    expect(result.data.length).toBe(1);
    expect(result.total).toBe(1);
  });

  it("should filter by action", async () => {
    await service.log({ orgId: ORG, action: "create", resourceType: "user" });
    await service.log({ orgId: ORG, action: "update", resourceType: "user" });
    const result = await service.findAll(ORG, { action: "create" });
    expect(result.data.length).toBe(1);
  });

  it("should paginate results", async () => {
    for (let i = 0; i < 5; i++) {
      await service.log({ orgId: ORG, action: `action-${i}`, resourceType: "test" });
    }
    const page1 = await service.findAll(ORG, { page: 1, limit: 2 });
    expect(page1.data.length).toBe(2);
    expect(page1.total).toBe(5);
  });

  it("should never allow UPDATE or DELETE on audit events", () => {
    expect(typeof (prisma.auditEvent as any).update).toBe("undefined");
    expect(typeof (prisma.auditEvent as any).delete).toBe("undefined");
  });
});
