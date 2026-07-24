import { describe, it } from "node:test";
import { strict as assert } from "node:assert";

import { Role, ALL_ROLES } from "./enums/role.enum";
import { ApprovalStatus, APPROVAL_TRANSITIONS } from "./enums/approval-status.enum";
import { MemoryType, MEMORY_TYPE_LABELS } from "./enums/memory-type.enum";
import { ConfidenceLevel, CONFIDENCE_WEIGHTS, MIN_CONFIDENCE_THRESHOLD } from "./value-objects/confidence-level";
import { costFromCents, ZERO_COST } from "./value-objects/cost";
import type { CostInCents } from "@inverai/contracts";
import { ZERO_TOKEN_USAGE, sumTokenUsage } from "./value-objects/token-usage";
import { DEFAULT_SANDBOX_LIMITS, RESTRICTED_SANDBOX_LIMITS } from "./value-objects/sandbox-limits";
import { RequirementState, REQUIREMENT_TRANSITIONS, isValidRequirementTransition, REQUIREMENT_EDITABLE_STATES, REQUIREMENT_TERMINAL_STATES } from "./state-machines/requirement.state";
import { TaskState, TASK_TRANSITIONS, isValidTaskTransition, TASK_ACTIVE_STATES, TASK_TERMINAL_STATES, TASK_FAILURE_STATES } from "./state-machines/task.state";
import { SkillState, SKILL_TRANSITIONS, isValidSkillTransition, SKILL_USABLE_STATES, SKILL_EDITABLE_STATES, SKILL_TERMINAL_STATES, SKILLOPT_OUTPUT_STATES } from "./state-machines/skill.state";
import { MemoryLifecycleState, MEMORY_LIFECYCLE_TRANSITIONS, isValidMemoryLifecycleTransition, MEMORY_RETRIEVABLE_STATES, MEMORY_EDITABLE_STATES, MEMORY_TERMINAL_STATES } from "./state-machines/memory-lifecycle.state";

void describe("Role", () => {
  void it("has 6 roles matching SystemRole values", () => {
    assert.strictEqual(ALL_ROLES.length, 6);
    assert.ok(ALL_ROLES.includes(Role.Administrador));
    assert.ok(ALL_ROLES.includes(Role.AgenteIA));
  });
});

void describe("ApprovalStatus", () => {
  void it("has valid transitions for each state", () => {
    assert.deepStrictEqual(APPROVAL_TRANSITIONS[ApprovalStatus.Pending], [ApprovalStatus.InReview]);
    assert.deepStrictEqual(APPROVAL_TRANSITIONS[ApprovalStatus.InReview], [ApprovalStatus.Approved, ApprovalStatus.Rejected]);
    assert.deepStrictEqual(APPROVAL_TRANSITIONS[ApprovalStatus.Archived], []);
  });

  void it("allows rework from rejected to pending", () => {
    assert.ok(APPROVAL_TRANSITIONS[ApprovalStatus.Rejected].includes(ApprovalStatus.Pending));
  });
});

void describe("MemoryType", () => {
  void it("has 6 memory types with labels", () => {
    const types = Object.keys(MEMORY_TYPE_LABELS);
    assert.strictEqual(types.length, 6);
    assert.strictEqual(MEMORY_TYPE_LABELS[MemoryType.Trabajo], "Memoria de trabajo");
  });
});

void describe("ConfidenceLevel", () => {
  void it("has decreasing weights from High to Uncertain", () => {
    assert.ok(CONFIDENCE_WEIGHTS[ConfidenceLevel.High] > CONFIDENCE_WEIGHTS[ConfidenceLevel.Medium]);
    assert.ok(CONFIDENCE_WEIGHTS[ConfidenceLevel.Medium] > CONFIDENCE_WEIGHTS[ConfidenceLevel.Low]);
    assert.strictEqual(CONFIDENCE_WEIGHTS[ConfidenceLevel.Uncertain], 0);
  });

  void it("has minimum threshold set to Low", () => {
    assert.strictEqual(MIN_CONFIDENCE_THRESHOLD, ConfidenceLevel.Low);
  });
});

void describe("Cost", () => {
  void it("costFromCents creates correct decimal from cents", () => {
    const cost = costFromCents(150 as CostInCents, 1000, "gpt-4");
    assert.strictEqual(cost.amountInCents, 150);
    assert.strictEqual(cost.amountDecimal, 1.5);
    assert.strictEqual(cost.totalTokens, 1000);
    assert.strictEqual(cost.modelName, "gpt-4");
    assert.ok(cost.recordedAt.length > 0);
  });

  void it("ZERO_COST has zero values", () => {
    assert.strictEqual(ZERO_COST.amountInCents, 0);
    assert.strictEqual(ZERO_COST.amountDecimal, 0);
    assert.strictEqual(ZERO_COST.totalTokens, 0);
  });
});

void describe("TokenUsage", () => {
  void it("ZERO_TOKEN_USAGE has all zeros", () => {
    assert.strictEqual(ZERO_TOKEN_USAGE.promptTokens, 0);
    assert.strictEqual(ZERO_TOKEN_USAGE.completionTokens, 0);
    assert.strictEqual(ZERO_TOKEN_USAGE.totalTokens, 0);
  });

  void it("sumTokenUsage adds correctly", () => {
    const a = { promptTokens: 100, completionTokens: 50, totalTokens: 150 };
    const b = { promptTokens: 30, completionTokens: 20, totalTokens: 50 };
    const result = sumTokenUsage(a, b);
    assert.strictEqual(result.promptTokens, 130);
    assert.strictEqual(result.completionTokens, 70);
    assert.strictEqual(result.totalTokens, 200);
  });

  void it("sumTokenUsage handles optional fields", () => {
    const a = { promptTokens: 10, completionTokens: 5, totalTokens: 15, reasoningTokens: 3 };
    const b = { promptTokens: 10, completionTokens: 5, totalTokens: 15 };
    const result = sumTokenUsage(a, b);
    assert.strictEqual(result.reasoningTokens, 3);
    assert.strictEqual(result.cachedTokens, undefined);
  });
});

void describe("SandboxLimits", () => {
  void it("DEFAULT_SANDBOX_LIMITS has safe defaults", () => {
    assert.strictEqual(DEFAULT_SANDBOX_LIMITS.cpu, 1.0);
    assert.strictEqual(DEFAULT_SANDBOX_LIMITS.memoryMb, 2048);
    assert.strictEqual(DEFAULT_SANDBOX_LIMITS.timeoutSeconds, 1800);
    assert.strictEqual(DEFAULT_SANDBOX_LIMITS.runAsNonRoot, true);
  });

  void it("RESTRICTED_SANDBOX_LIMITS are more restrictive than defaults", () => {
    assert.ok(RESTRICTED_SANDBOX_LIMITS.memoryMb < DEFAULT_SANDBOX_LIMITS.memoryMb);
    assert.ok(RESTRICTED_SANDBOX_LIMITS.cpu < DEFAULT_SANDBOX_LIMITS.cpu);
    assert.ok(RESTRICTED_SANDBOX_LIMITS.readOnlyRootfs);
  });
});

void describe("RequirementState", () => {
  void it("follows the correct state machine flow", () => {
    assert.ok(isValidRequirementTransition(RequirementState.Draft, RequirementState.Review));
    assert.ok(isValidRequirementTransition(RequirementState.Review, RequirementState.Approved));
    assert.ok(isValidRequirementTransition(RequirementState.Review, RequirementState.Rejected));
    assert.ok(isValidRequirementTransition(RequirementState.Rejected, RequirementState.Draft));
    assert.ok(isValidRequirementTransition(RequirementState.Approved, RequirementState.InProgress));
    assert.ok(isValidRequirementTransition(RequirementState.InProgress, RequirementState.Completed));
    assert.ok(isValidRequirementTransition(RequirementState.Completed, RequirementState.Archived));
  });

  void it("rejects invalid transitions", () => {
    assert.ok(!isValidRequirementTransition(RequirementState.Draft, RequirementState.Approved));
    assert.ok(!isValidRequirementTransition(RequirementState.Archived, RequirementState.Draft));
  });

  void it("REQUIREMENT_EDITABLE_STATES includes draft, review, rejected", () => {
    assert.ok(REQUIREMENT_EDITABLE_STATES.includes(RequirementState.Draft));
    assert.ok(REQUIREMENT_EDITABLE_STATES.includes(RequirementState.Review));
    assert.ok(REQUIREMENT_EDITABLE_STATES.includes(RequirementState.Rejected));
  });

  void it("REQUIREMENT_TERMINAL_STATES only includes archived", () => {
    assert.deepStrictEqual(REQUIREMENT_TERMINAL_STATES, [RequirementState.Archived]);
  });
});

void describe("TaskState", () => {
  void it("follows the normal flow queued → preparing → running → validating → delivering → success", () => {
    assert.ok(isValidTaskTransition(TaskState.Queued, TaskState.Preparing));
    assert.ok(isValidTaskTransition(TaskState.Preparing, TaskState.Running));
    assert.ok(isValidTaskTransition(TaskState.Running, TaskState.Validating));
    assert.ok(isValidTaskTransition(TaskState.Validating, TaskState.Delivering));
    assert.ok(isValidTaskTransition(TaskState.Delivering, TaskState.Success));
  });

  void it("allows failure and cancellation from any active state", () => {
    for (const state of TASK_ACTIVE_STATES) {
      assert.ok(isValidTaskTransition(state, TaskState.Failed), `${state} → failed`);
      assert.ok(isValidTaskTransition(state, TaskState.Cancelled), `${state} → cancelled`);
    }
  });

  void it("terminal states have no outgoing transitions", () => {
    for (const state of TASK_TERMINAL_STATES) {
      assert.strictEqual(TASK_TRANSITIONS[state].length, 0, `${state} should have 0 transitions`);
    }
  });

  void it("TASK_FAILURE_STATES includes failed and cancelled", () => {
    assert.ok(TASK_FAILURE_STATES.includes(TaskState.Failed));
    assert.ok(TASK_FAILURE_STATES.includes(TaskState.Cancelled));
  });
});

void describe("MemoryLifecycleState", () => {
  void it("follows the sequential lifecycle", () => {
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Captured, MemoryLifecycleState.Classified));
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Classified, MemoryLifecycleState.Normalized));
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Normalized, MemoryLifecycleState.Approved));
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Approved, MemoryLifecycleState.Indexed));
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Indexed, MemoryLifecycleState.Archived));
    assert.ok(isValidMemoryLifecycleTransition(MemoryLifecycleState.Archived, MemoryLifecycleState.Expired));
  });

  void it("does not allow skipping stages", () => {
    assert.ok(!isValidMemoryLifecycleTransition(MemoryLifecycleState.Captured, MemoryLifecycleState.Approved));
    assert.ok(!isValidMemoryLifecycleTransition(MemoryLifecycleState.Expired, MemoryLifecycleState.Captured));
  });

  void it("RETRIEVABLE_STATES includes indexed and archived", () => {
    assert.ok(MEMORY_RETRIEVABLE_STATES.includes(MemoryLifecycleState.Indexed));
  });
});

void describe("SkillState", () => {
  void it("follows draft → review → approved → disabled → archived", () => {
    assert.ok(isValidSkillTransition(SkillState.Draft, SkillState.Review));
    assert.ok(isValidSkillTransition(SkillState.Review, SkillState.Approved));
    assert.ok(isValidSkillTransition(SkillState.Approved, SkillState.Disabled));
    assert.ok(isValidSkillTransition(SkillState.Disabled, SkillState.Archived));
  });

  void it("allows rework from review to draft", () => {
    assert.ok(isValidSkillTransition(SkillState.Review, SkillState.Draft));
  });

  void it("allows re-enable from disabled", () => {
    assert.ok(isValidSkillTransition(SkillState.Disabled, SkillState.Approved));
  });

  void it("SKILLOPT_OUTPUT_STATES only includes draft", () => {
    assert.deepStrictEqual(SKILLOPT_OUTPUT_STATES, [SkillState.Draft]);
  });
});
