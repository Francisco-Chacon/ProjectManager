import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  escapeMarkdown,
  buildPRBody,
  type PRBodyData,
} from "./pull-request.template";

void describe("escapeMarkdown", () => {
  void it("escapes asterisks", () => {
    assert.strictEqual(escapeMarkdown("hello *world*"), "hello \\*world\\*");
  });

  void it("escapes underscores", () => {
    assert.strictEqual(escapeMarkdown("hello _world_"), "hello \\_world\\_");
  });

  void it("escapes backticks", () => {
    assert.strictEqual(escapeMarkdown("`code`"), "\\`code\\`");
  });

  void it("escapes brackets and parens", () => {
    assert.strictEqual(escapeMarkdown("[link](url)"), "\\[link\\]\\(url\\)");
  });

  void it("escapes hash symbols", () => {
    assert.strictEqual(escapeMarkdown("# heading"), "\\# heading");
  });
});

void describe("buildPRBody", () => {
  const sampleData: PRBodyData = {
    requirementRef: "REQ-42",
    objective: "Added user login feature",
    plan: "Implement JWT-based authentication",
    files: [
      { path: "src/auth.ts", action: "created", additions: 50, deletions: 0 },
      { path: "src/config.ts", action: "modified", additions: 5, deletions: 3 },
    ],
    testResults: [
      { name: "auth test", status: "passed", duration: 100 },
      { name: "integration", status: "failed", duration: 200 },
    ],
    risks: ["Token expiration not handled"],
    warnings: ["Check permissions"],
    validationSteps: ["Review auth flow", "Test token refresh"],
    model: "gpt-4",
    skills: ["code-review"],
    tools: ["opencode"],
    evidence: ["Coverage increased by 5%"],
    incomplete: ["Rate limiting"],
  };

  void it("produces a proper PR body", () => {
    const body = buildPRBody(sampleData);
    assert.ok(body.includes("Added user login feature"));
    assert.ok(body.includes("JWT"));
    assert.ok(body.includes("auth"));
    assert.ok(body.includes("auth test"));
    assert.ok(body.includes("Token expiration"));
    assert.ok(body.includes("Check permissions"));
    assert.ok(body.includes("Review auth flow"));
    assert.ok(body.includes("opencode"));
    assert.ok(body.includes("Coverage increased"));
    assert.ok(body.includes("Rate limiting"));
  });
});
