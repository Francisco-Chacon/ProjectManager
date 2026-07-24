import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { SystemRole } from "@inverai/contracts";
import type { RequestContext, OrgId, ProjectId, RepoId, CorrelationId } from "@inverai/contracts";
import {
  AuthorizationService,
  AuthorizationError,
  authorizationService,
} from "./authorization.service";

function ctx(overrides?: Partial<RequestContext>): RequestContext {
  return {
    organizationId: "org-1" as OrgId,
    projectId: "proj-1" as ProjectId,
    userId: "user-1" as never,
    correlationId: "corr-1" as CorrelationId,
    roles: [SystemRole.Desarrollador, SystemRole.Revisor],
    permissions: [],
    ...overrides,
  };
}

void describe("AuthorizationService", () => {
  const validCtx = ctx();
  const validResource = {
    type: "repository" as const,
    organizationId: "org-1" as OrgId,
    projectId: "proj-1" as ProjectId,
    repositoryId: "repo-1" as RepoId,
  };

  void it("can be instantiated", () => {
    const service = new AuthorizationService();
    assert.ok(service instanceof AuthorizationService);
  });

  void it("authorize returns allowed:true for valid context", () => {
    const service = new AuthorizationService();
    const result = service.authorize(validCtx, validResource, "task:view");
    assert.strictEqual(result.allowed, true);
  });

  void it("authorize returns denied for missing permission", () => {
    const service = new AuthorizationService();
    const clientCtx = ctx({ roles: [SystemRole.Cliente] });
    const result = service.authorize(clientCtx, validResource, "task:view");
    assert.strictEqual(result.allowed, false);
    assert.ok(result.reason?.includes("RBAC"));
  });

  void it("authorize returns denied for cross-org access", () => {
    const service = new AuthorizationService();
    const crossOrgResource = { ...validResource, organizationId: "org-2" as OrgId };
    const result = service.authorize(validCtx, crossOrgResource, "task:view");
    assert.strictEqual(result.allowed, false);
    assert.ok(result.reason?.includes("Organization mismatch"));
  });

  void it("assertAuthorized throws AuthorizationError when denied", () => {
    const service = new AuthorizationService();
    const clientCtx = ctx({ roles: [SystemRole.Cliente] });
    assert.throws(
      () => service.assertAuthorized(clientCtx, validResource, "task:view"),
      AuthorizationError,
    );
  });

  void it("assertAuthorized does not throw when allowed", () => {
    const service = new AuthorizationService();
    assert.doesNotThrow(() =>
      service.assertAuthorized(validCtx, validResource, "task:view"),
    );
  });

  void it("filterByOrg filters correctly", () => {
    const service = new AuthorizationService();
    const items = [
      { organizationId: "org-1" as OrgId, name: "a" },
      { organizationId: "org-2" as OrgId, name: "b" },
      { organizationId: "org-1" as OrgId, name: "c" },
    ];
    const filtered = service.filterByOrg(items, "org-1" as OrgId);
    assert.strictEqual(filtered.length, 2);
    assert.strictEqual(filtered[0]!.name, "a");
    assert.strictEqual(filtered[1]!.name, "c");
  });

  void it("buildOrgFilter returns an org filter object", () => {
    const service = new AuthorizationService();
    const filter = service.buildOrgFilter("org-42" as OrgId);
    assert.deepStrictEqual(filter, { organizationId: "org-42" });
  });

  it("setAllowlist and isAllowlisted work together", () => {
    const service = new AuthorizationService();
    service.setAllowlist("task:execute", ["desarrollador"]);
    assert.strictEqual(service.isAllowlisted("task:execute", "desarrollador"), true);
    assert.strictEqual(service.isAllowlisted("task:execute", "cliente"), false);
  });

  it("singleton authorizationService is an AuthorizationService instance", () => {
    assert.ok(authorizationService instanceof AuthorizationService);
  });
});
