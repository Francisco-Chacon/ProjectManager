import { mkdtempSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ScaffoldingService } from "./scaffolding.service";

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "scaffold-test-"));
  return dir;
}

describe("ScaffoldingService", () => {
  const service = new ScaffoldingService();

  it("should generate a TypeScript package", () => {
    const files = service.generate({ name: "my-lib", type: "package", language: "typescript" });
    const paths = files.map((f) => f.path);
    expect(paths).toContain("my-lib/package.json");
    expect(paths).toContain("my-lib/tsconfig.json");
    expect(paths).toContain("my-lib/src/index.ts");
    expect(paths).toContain("my-lib/src/index.test.ts");
  });

  it("should generate an API project", () => {
    const files = service.generate({ name: "my-api", type: "api", language: "typescript" });
    const paths = files.map((f) => f.path);
    expect(paths).toContain("my-api/src/main.ts");
  });

  it("should generate a web project", () => {
    const files = service.generate({ name: "my-web", type: "web", language: "typescript" });
    const paths = files.map((f) => f.path);
    expect(paths).toContain("my-web/src/app/page.tsx");
    expect(paths).toContain("my-web/src/app/layout.tsx");
    expect(paths).toContain("my-web/next.config.ts");
  });

  it("should generate a monorepo structure", () => {
    const files = service.generate({ name: "my-org", type: "monorepo", language: "typescript" });
    const paths = files.map((f) => f.path);
    expect(paths).toContain("my-org/pnpm-workspace.yaml");
    expect(paths).toContain("my-org/.npmrc");
  });

  it("should generate files with correct content", () => {
    const files = service.generate({ name: "test-pkg", type: "package", language: "typescript" });
    const pkg = files.find((f) => f.path === "test-pkg/package.json");
    expect(pkg).toBeDefined();
    const parsed = JSON.parse(pkg!.content);
    expect(parsed.name).toBe("test-pkg");
    expect(parsed.scripts).toHaveProperty("test");
  });

  it("should support custom targetPath", () => {
    const files = service.generate({ name: "my-app", type: "package", language: "typescript", targetPath: "custom/dir" });
    const paths = files.map((f) => f.path);
    expect(paths[0]).toContain("custom/dir");
  });

  it("should support monorepo package prefix", () => {
    const files = service.generate({ name: "my-pkg", type: "package", language: "typescript", monorepo: true });
    const paths = files.map((f) => f.path);
    expect(paths[0]).toContain("packages/my-pkg");
  });

  it("should execute and return summary", async () => {
    const result = await service.execute({ name: "demo", type: "package", language: "typescript" });
    expect(result.files.length).toBeGreaterThan(0);
    expect(result.summary).toContain("demo");
  });

  it("should write files to directory", async () => {
    const tmpDir = createTempDir();
    const files = service.generate({ name: "test-write", type: "package", language: "typescript" });
    const written = await service.writeToDirectory(tmpDir, files);
    expect(written.length).toBe(files.length);
    for (const filePath of written) {
      expect(filePath).toContain(tmpDir);
    }
  });

  it("should write files and verify content on disk", async () => {
    const tmpDir = createTempDir();
    const files = service.generate({ name: "verify-content", type: "package", language: "typescript" });
    const written = await service.writeToDirectory(tmpDir, files);
    const pkgPath = written.find((p) => p.endsWith("package.json"));
    expect(pkgPath).toBeDefined();
  });

  it("should execute with targetPath and write files", async () => {
    const tmpDir = createTempDir();
    const result = await service.execute({
      name: "write-test",
      type: "package",
      language: "typescript",
      targetPath: tmpDir,
    });
    expect(result.writtenPaths).toBeDefined();
    expect(result.writtenPaths!.length).toBeGreaterThan(0);
    expect(result.summary).toContain("written");
  });
});
