import { Test, TestingModule } from "@nestjs/testing";
import { PrismaService } from "../../common/database/prisma.service";
import { ActivityService } from "./activity.service";

describe("ActivityService", () => {
  let service: ActivityService;
  let prisma: PrismaService;

  const now = new Date();
  const mockPrisma = {
    task: {
      findMany: jest.fn(),
    },
    auditEvent: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ActivityService>(ActivityService);
    prisma = module.get<PrismaService>(PrismaService);
    jest.clearAllMocks();
  });

  describe("getOrgActivity", () => {
    it("returns merged activity feed sorted by date", async () => {
      mockPrisma.task.findMany
        .mockResolvedValueOnce([
          { id: "t1", type: "code_generation", status: "queued", createdAt: now, createdBy: "u1" },
        ])
        .mockResolvedValueOnce([
          { id: "t2", repositoryId: "r1", status: "running", createdBy: "u2", updatedAt: now },
        ]);
      mockPrisma.auditEvent.findMany.mockResolvedValue([
        { id: "a1", action: "user.invited", userId: "u3", metadata: null, createdAt: new Date(now.getTime() + 1000) },
      ]);

      const result = await service.getOrgActivity("org1");
      expect(result.events.length).toBe(2);
      expect(result.activeTasks).toHaveLength(1);
      expect(result.activeCount).toBe(1);
    });

    it("handles empty activity", async () => {
      mockPrisma.task.findMany.mockResolvedValue([]);
      mockPrisma.task.findMany.mockResolvedValue([]);
      mockPrisma.auditEvent.findMany.mockResolvedValue([]);

      const result = await service.getOrgActivity("org1");
      expect(result.events).toHaveLength(0);
      expect(result.activeCount).toBe(0);
    });
  });
});
