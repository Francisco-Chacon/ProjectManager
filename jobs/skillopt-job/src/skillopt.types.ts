export interface TrainingData {
  id: string;
  input: string;
  expectedOutput: string;
  skillId: string;
  metadata: Record<string, unknown>;
  dataClassification: string;
}

export interface ValidationResult {
  valid: boolean;
  cleaned: boolean;
  removedCount: number;
  issues: ValidationIssue[];
  cleanedData: TrainingData[];
}

export interface ValidationIssue {
  type: "secret" | "pii" | "classification" | "content";
  dataId: string;
  field: string;
  reason: string;
}

export interface OptimizationResult {
  skillId: string;
  candidateVersion: number;
  optimizedContent: string;
  evidence: OptimizationEvidence;
  trainingStats: TrainingStats;
}

export interface OptimizationEvidence {
  beforeMetrics: {
    accuracy: number;
    relevance: number;
    completion: number;
  };
  afterMetrics: {
    accuracy: number;
    relevance: number;
    completion: number;
  };
  validationSetSize: number;
  testSetSize: number;
  improvementAreas: string[];
  regressionRisks: string[];
}

export interface TrainingStats {
  totalSamples: number;
  trainingSetSize: number;
  validationSetSize: number;
  testSetSize: number;
  cycles: number;
  convergenceReached: boolean;
}

export interface SkillCandidate {
  skillId: string;
  version: number;
  originalContent: string;
  optimizedContent: string;
  evidence: OptimizationEvidence;
  status: "draft";
}

export interface DataSplit {
  training: TrainingData[];
  validation: TrainingData[];
  test: TrainingData[];
}
