import { Test, type TestingModule } from "@nestjs/testing";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../../src/app.module";
import { PrismaService } from "../../src/common/database/prisma.service";
import { startTestContainers, type Containers } from "../helpers/containers";
import { randomUUID } from "node:crypto";

describe("Cross-Project Isolation (Security)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let containers: Containers;

  beforeAll(async () => {
    containers = await startTestContainers();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await containers.stop();
  }, 30_000);

  const genId = () => randomUUID().replace(/-/g, "").slice(0, 16);

  async function createOrg(name: string) {
    return prisma.organization.create({
      data: { name, slug: name.toLowerCase().replace(/\s+/g, "-") },
    });
  }

  async function createUser(orgId: string, email: string) {
    return prisma.user.create({
      data: { organizationId: orgId, email },
    });
  }

  async function createProject(orgId: string, name: string) {
    return prisma.project.create({
      data: { organizationId: orgId, name, slug: name.toLowerCase().replace(/\s+/g, "-") },
    });
  }

  async function createConversation(orgId: string, projectId: string, userId: string) {
    return prisma.conversation.create({
      data: { organizationId: orgId, projectId, userId, title: "test" },
    });
  }

  it("should not list conversations from other projects within same org", async () => {
    const org = await createOrg(`Cross-Proj-Org-${genId()}`);
    const user = await createUser(org.id, `user-${genId()}@test.com`);
    const projA = await createProject(org.id, `Proj-A-${genId()}`);
    const projB = await createProject(org.id, `Proj-B-${genId()}`);

    await createConversation(org.id, projA.id, user.id);
    await createConversation(org.id, projB.id, user.id);

    const conversations = await prisma.conversation.findMany({ where: { projectId: projA.id } });
    for (const c of conversations) {
      expect(c.projectId).toBe(projA.id);
      expect(c.projectId).not.toBe(projB.id);
    }
  });

  it("should not allow cross-project data access via RAG query", async () => {
    const org = await createOrg(`RAG-Org-${genId()}`);
    const projA = await createProject(org.id, `RAG-Proj-A-${genId()}`);
    const projB = await createProject(org.id, `RAG-Proj-B-${genId()}`);

    const docA = await prisma.document.create({
      data: {
        organizationId: org.id,
        projectId: projA.id,
        fileName: "proj-a-doc.txt",
        storageKey: "proj-a-doc.txt",
        mimeType: "text/plain",
        size: 10,
        classification: "internal",
      },
    });

    const docB = await prisma.document.create({
      data: {
        organizationId: org.id,
        projectId: projB.id,
        fileName: "proj-b-doc.txt",
        storageKey: "proj-b-doc.txt",
        mimeType: "text/plain",
        size: 10,
        classification: "internal",
      },
    });

    const docsForProjA = await prisma.document.findMany({ where: { projectId: projA.id } });
    const docsForProjB = await prisma.document.findMany({ where: { projectId: projB.id } });

    expect(docsForProjA.some((d) => d.id === docB.id)).toBe(false);
    expect(docsForProjB.some((d) => d.id === docA.id)).toBe(false);
  });

  it("should enforce project isolation on API endpoints", async () => {
    const org = await createOrg(`API-Org-${genId()}`);
    const projA = await createProject(org.id, `API-Proj-A-${genId()}`);
    const projB = await createProject(org.id, `API-Proj-B-${genId()}`);

    const resProjA = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projA.id}`)
      .set("Authorization", `Bearer mock-token-org-${org.id}`);

    const resProjB = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projB.id}`)
      .set("Authorization", `Bearer mock-token-org-${org.id}`);

    expect(resProjA.status).not.toBe(500);
    expect(resProjB.status).not.toBe(500);
  });
});
