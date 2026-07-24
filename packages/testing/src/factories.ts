import { SystemRole } from "@inverai/contracts";
import type {
  OrgId,
  ProjectId,
  UserId,
  RepoId,
  TaskId,
  RunId,
  CorrelationId,
  RequestContext,
} from "@inverai/contracts";

export function createTestOrg(overrides?: Partial<{ id: string }>): { id: OrgId; name: string } {
  return {
    id: (overrides?.id ?? "org_test_00000000-0000-0000-0000-000000000001") as OrgId,
    name: "Test Organization",
  };
}

export function createTestProject(orgId: OrgId, overrides?: Partial<{ id: string }>): { id: ProjectId; orgId: OrgId; name: string } {
  return {
    id: (overrides?.id ?? "proj_test_00000000-0000-0000-0000-000000000001") as ProjectId,
    orgId,
    name: "Test Project",
  };
}

export function createTestUser(overrides?: Partial<{ id: string }>): { id: UserId; email: string } {
  return {
    id: (overrides?.id ?? "user_test_00000000-0000-0000-0000-000000000001") as UserId,
    email: "test@inverai.dev",
  };
}

export function createTestRepo(projectId: ProjectId, overrides?: Partial<{ id: string }>): { id: RepoId; projectId: ProjectId; name: string } {
  return {
    id: (overrides?.id ?? "repo_test_00000000-0000-0000-0000-000000000001") as RepoId,
    projectId,
    name: "test-repo",
  };
}

export function createTestTask(projectId: ProjectId, overrides?: Partial<{ id: string }>): { id: TaskId; projectId: ProjectId } {
  return {
    id: (overrides?.id ?? "task_test_00000000-0000-0000-0000-000000000001") as TaskId,
    projectId,
  };
}

export function createTestRun(taskId: TaskId, overrides?: Partial<{ id: string }>): { id: RunId; taskId: TaskId } {
  return {
    id: (overrides?.id ?? "run_test_00000000-0000-0000-0000-000000000001") as RunId,
    taskId,
  };
}

export function createTestCorrelationId(suffix?: string): CorrelationId {
  return `corr_test_${suffix ?? "001"}` as CorrelationId;
}

export function createTestRequestContext(overrides?: Partial<{
  organizationId: OrgId;
  projectId: ProjectId;
  userId: UserId;
  roles: SystemRole[];
}>): RequestContext {
  return {
    organizationId: (overrides?.organizationId ?? createTestOrg().id),
    projectId: (overrides?.projectId ?? createTestProject(createTestOrg().id).id),
    userId: (overrides?.userId ?? createTestUser().id),
    correlationId: createTestCorrelationId(),
    roles: overrides?.roles ?? [SystemRole.Administrador],
    permissions: ["*"],
  };
}

export function placeholder(): string {
  return "Test factories — not yet implemented";
}
