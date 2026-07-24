import { Test, type TestingModule } from "@nestjs/testing";
import { WebhooksService } from "./webhooks.service";
import { PrismaService } from "../../common/database/prisma.service";
import { createHmac } from "node:crypto";

describe("WebhooksService", () => {
  let service: WebhooksService;
  let mockRepo: jest.Mock;
  let mockAudit: jest.Mock;

  beforeEach(async () => {
    mockRepo = jest.fn();
    mockAudit = jest.fn();

    const prisma = {
      repository: { findFirst: mockRepo },
      auditEvent: { create: mockAudit },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: PrismaService, useValue: prisma as any },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
  });

  describe("verifySignature", () => {
    it("should return true for valid signature", () => {
      const payload = JSON.stringify({ test: true });
      const sig = createHmac("sha256", "dev-webhook-secret")
        .update(payload, "utf8")
        .digest("hex");
      expect(service.verifySignature(payload, `sha256=${sig}`)).toBe(true);
    });

    it("should return false for invalid signature", () => {
      expect(service.verifySignature('{"test":true}', "sha256=invalid")).toBe(false);
    });

    it("should return false for empty signature", () => {
      expect(service.verifySignature('{"test":true}', "")).toBe(false);
    });
  });

  describe("processEvent", () => {
    it("should handle ping events", async () => {
      await expect(service.processEvent(
        { event: "ping" as any, signature: "test", deliveryId: "del-1" },
        {},
      )).resolves.toBeUndefined();
    });

    it("should handle push events for known repositories", async () => {
      mockRepo.mockResolvedValue({
        id: "repo-1",
        organizationId: "org-1",
        projectId: "proj-1",
        fullName: "test/repo",
      });
      mockAudit.mockResolvedValue({ id: "audit-1" });

      await service.processEvent(
        { event: "push" as any, signature: "test", deliveryId: "del-2" },
        {
          ref: "refs/heads/main",
          repository: { full_name: "test/repo" },
          commits: [{ id: "abc123" }],
        },
      );

      expect(mockAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organizationId: "org-1",
            projectId: "proj-1",
            action: "github.push",
          }),
        }),
      );
    });

    it("should handle pull_request events", async () => {
      mockRepo.mockResolvedValue({
        id: "repo-1",
        organizationId: "org-1",
        projectId: "proj-1",
      });
      mockAudit.mockResolvedValue({ id: "audit-2" });

      await service.processEvent(
        { event: "pull_request" as any, signature: "test", deliveryId: "del-3" },
        {
          action: "opened",
          repository: { full_name: "test/repo" },
          pull_request: { number: 1, title: "Test PR", html_url: "https://github.com/test/repo/pull/1" },
        },
      );

      expect(mockAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: "github.pull_request.opened" }),
        }),
      );
    });

    it("should handle unknown repositories gracefully", async () => {
      mockRepo.mockResolvedValue(null);

      await expect(service.processEvent(
        { event: "push" as any, signature: "test", deliveryId: "del-4" },
        { ref: "refs/heads/main", repository: { full_name: "unknown/repo" } },
      )).resolves.toBeUndefined();

      expect(mockAudit).not.toHaveBeenCalled();
    });
  });
});
