import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { SkillOptService } from "./skillopt.service";
import type { TrainingData } from "./skillopt.types";

const sampleData: TrainingData[] = [
  {
    id: "1",
    input: "create a user registration form",
    expectedOutput: "a form with email, password, and submit",
    skillId: "skill-1",
    metadata: { language: "typescript" },
    dataClassification: "public",
  },
  {
    id: "2",
    input: "implement login endpoint",
    expectedOutput: "POST /api/login with JWT",
    skillId: "skill-1",
    metadata: { language: "typescript" },
    dataClassification: "internal",
  },
  {
    id: "3",
    input: "handle database migrations",
    expectedOutput: "prisma migrate dev",
    skillId: "skill-1",
    metadata: { framework: "prisma" },
    dataClassification: "internal",
  },
];

void describe("SkillOptService", () => {
  void it("validateData passes clean data", async () => {
    const svc = new SkillOptService();
    const result = await svc.validateData(sampleData);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.removedCount, 0);
  });

  void it("validateData removes data containing secrets", async () => {
    const svc = new SkillOptService();
    const dataWithSecret: TrainingData[] = [
      {
        ...sampleData[0]!,
        input: "use API key sk-abc123def456ghi789jkl012mno345pqr678stu901",
      },
    ];
    const result = await svc.validateData(dataWithSecret);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.removedCount, 1);
  });

  void it("validateData detects PII in training data", async () => {
    const svc = new SkillOptService();
    const dataWithPII: TrainingData[] = [
      {
        ...sampleData[0]!,
        input: "contact user@example.com for support",
      },
    ];
    const result = await svc.validateData(dataWithPII);
    assert.strictEqual(result.valid, true);
    assert.ok(result.cleanedData[0]!.expectedOutput.length > 0);
  });

  void it("validateData rejects restricted classification", async () => {
    const svc = new SkillOptService();
    const restrictedData: TrainingData[] = [
      {
        ...sampleData[0]!,
        dataClassification: "restricted",
      },
    ];
    const result = await svc.validateData(restrictedData);
    assert.strictEqual(result.valid, false);
  });

  void it("optimize produces a result with stats", async () => {
    const svc = new SkillOptService();
    const result = await svc.optimize("skill-1", sampleData);
    assert.strictEqual(result.skillId, "skill-1");
    assert.strictEqual(result.candidateVersion, 1);
    assert.ok(result.optimizedContent.length > 0);
    assert.ok(result.trainingStats.totalSamples > 0);
    assert.ok(result.trainingStats.cycles > 0);
  });

  void it("optimize fails with restricted data", async () => {
    const svc = new SkillOptService();
    const badData: TrainingData[] = [
      { ...sampleData[0]!, dataClassification: "restricted" },
    ];
    await assert.rejects(
      async () => svc.optimize("skill-1", badData),
      { message: /Data validation failed/ },
    );
  });

  void it("generateCandidate creates draft skill", async () => {
    const svc = new SkillOptService();
    const candidate = await svc.generateCandidate("skill-1", "optimized content", {
      beforeMetrics: { accuracy: 0.5, relevance: 0.5, completion: 0.5 },
      afterMetrics: { accuracy: 0.8, relevance: 0.8, completion: 0.8 },
      validationSetSize: 5,
      testSetSize: 5,
      improvementAreas: ["accuracy"],
      regressionRisks: ["None"],
    });
    assert.strictEqual(candidate.skillId, "skill-1");
    assert.strictEqual(candidate.status, "draft");
    assert.strictEqual(candidate.version, 1);
    assert.strictEqual(candidate.optimizedContent, "optimized content");
    assert.strictEqual(candidate.originalContent, "");
  });
});
