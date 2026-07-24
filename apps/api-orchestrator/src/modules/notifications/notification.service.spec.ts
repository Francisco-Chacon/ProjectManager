import { Test, TestingModule } from "@nestjs/testing";
import { PrismaService } from "../../common/database/prisma.service";
import { NotificationService } from "./notification.service";

describe("NotificationService", () => {
  let service: NotificationService;
  let prisma: PrismaService;

  const mockPrisma = {
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
    prisma = module.get<PrismaService>(PrismaService);
    jest.clearAllMocks();
  });

  describe("notify", () => {
    it("creates a single notification", async () => {
      mockPrisma.notification.create.mockResolvedValue({ id: "n1" });
      const result = await service.notify({
        orgId: "org1",
        userId: "u1",
        type: "task.approved",
        title: "Test",
        body: "Body",
      });
      expect(mockPrisma.notification.create).toHaveBeenCalledWith({
        data: { userId: "u1", type: "task.approved", title: "Test", body: "Body", organizationId: "org1", read: false },
      });
      expect(result).toEqual({ id: "n1" });
    });
  });

  describe("notifyOrg", () => {
    it("sends notification to all org users", async () => {
      mockPrisma.user.findMany.mockResolvedValue([{ id: "u1" }, { id: "u2" }]);
      mockPrisma.notification.createMany.mockResolvedValue({ count: 2 });
      await service.notifyOrg("org1", "task.completed", "Done", "PR ready");
      expect(mockPrisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          { organizationId: "org1", userId: "u1", type: "task.completed", title: "Done", body: "PR ready" },
          { organizationId: "org1", userId: "u2", type: "task.completed", title: "Done", body: "PR ready" },
        ],
      });
    });

    it("skips when no users", async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      await service.notifyOrg("org1", "x", "x", "x");
      expect(mockPrisma.notification.createMany).not.toHaveBeenCalled();
    });
  });

  describe("findByUser", () => {
    it("returns paginated notifications with unread count", async () => {
      mockPrisma.notification.findMany.mockResolvedValue([{ id: "n1" }]);
      mockPrisma.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
      const result = await service.findByUser("org1", "u1");
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.unread).toBe(0);
    });

    it("filters by unread", async () => {
      mockPrisma.notification.findMany.mockResolvedValue([]);
      mockPrisma.notification.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      await service.findByUser("org1", "u1", true);
      expect(mockPrisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ read: false }) }),
      );
    });
  });

  describe("markRead / markAllRead", () => {
    it("marks single notification as read", async () => {
      mockPrisma.notification.updateMany.mockResolvedValue({ count: 1 });
      await service.markRead("org1", "u1", "n1");
      expect(mockPrisma.notification.updateMany).toHaveBeenCalledWith({
        where: { id: "n1", organizationId: "org1", userId: "u1" },
        data: { read: true },
      });
    });

    it("marks all notifications as read", async () => {
      mockPrisma.notification.updateMany.mockResolvedValue({ count: 3 });
      await service.markAllRead("org1", "u1");
      expect(mockPrisma.notification.updateMany).toHaveBeenCalledWith({
        where: { organizationId: "org1", userId: "u1", read: false },
        data: { read: true },
      });
    });
  });
});
