export type MLModelId =
  | 'logistic_regression'
  | 'decision_tree'
  | 'random_forest'
  | 'sgd_classifier';

export type MLRunStatus =
  | 'idle'
  | 'preparing'
  | 'training'
  | 'validating'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface MLLogEntry {
  timestamp: string;
  level: string;
  message: string;
}

export interface MLFoldScore {
  fold: number;
  valAccuracy: number;
  trainAccuracy: number;
  trainSamples: number;
  valSamples: number;
}

export interface MLLearningPoint {
  trainSamples: number;
  fractionPct: number;
  trainAccuracy: number;
  valAccuracy: number;
}

export interface MLLossPoint {
  epoch: number;
  loss: number;
  trainAccuracy: number;
}

export interface MLCurvePoint {
  x: number;
  y: number;
  threshold?: number;
}

export interface MLCellSample {
  record_id: string;
  group_id: string;
  department: string;
  channel: string;
  completeness_ratio: number | null;
  format_score: number | null;
  missing_fields_count: number;
  actual_label: string;
  predicted_label: string;
  score: number;
}

export interface MLEvaluationRecord {
  id: number;
  runId: string;
  evalNumber: number;
  isRepeated: boolean;
  testPartitionHash: string;
  testCount: number;
  testAccuracy: number | null;
  balancedAccuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  auroc: number | null;
  avgPrecision: number | null;
  majorityBaseline: number | null;
  generalizationGap: number | null;
  confusionMatrix: { tp: number; tn: number; fp: number; fn: number; total: number };
  cellSamples: { tp: MLCellSample[]; tn: MLCellSample[]; fp: MLCellSample[]; fn: MLCellSample[] };
  rocCurve: MLCurvePoint[];
  prCurve: MLCurvePoint[];
  durationMs: number;
  createdAt: string;
}

export interface MLRunRecord {
  runId: string;
  experimentName: string;
  modelName: MLModelId;
  modelLabel: string;
  datasetVersion: string;
  trainPct: number;
  testPct: number;
  cvFolds: number;
  randomSeed: number;
  classBalancing: boolean;
  notes: string;
  params: Record<string, number | string | null>;
  status: MLRunStatus;
  isVerificationRun: boolean;
  trainCount: number;
  testCount: number;
  trainAccuracy: number | null;
  valAccuracyMean: number | null;
  valAccuracyStd: number | null;
  valAccuracyMin: number | null;
  valAccuracyMax: number | null;
  testAccuracy: number | null;
  balancedAccuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  auroc: number | null;
  avgPrecision: number | null;
  majorityBaseline: number | null;
  generalizationGap: number | null;
  trainDurationMs: number | null;
  testDurationMs: number | null;
  cvFoldsData: MLFoldScore[];
  learningCurve: MLLearningPoint[];
  lossCurve: MLLossPoint[];
  logs: MLLogEntry[];
  testPartitionHash: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  evaluationCount?: number;
  evaluations?: MLEvaluationRecord[];
  latestEvaluation?: MLEvaluationRecord | null;
  live?: {
    status: MLRunStatus;
    currentFold: number;
    totalFolds: number;
    operation: string;
    progressPct: number;
    elapsedMs: number;
    logs: MLLogEntry[];
  };
}

export interface MLOverviewStats {
  totalExperiments: number;
  trainingRuns: number;
  testingRuns: number;
  independentTestSets: number;
  latestTestAccuracy: number | null;
  latestTestRunId: string | null;
  bestValidationScore: number | null;
  bestValidationRunId: string | null;
  totalTrainingTimeMs: number;
  datasetVersion: string;
  datasetRecords: number;
}

export interface MLValidationTestResult {
  id: string;
  name: string;
  expected: string;
  actual: string;
  durationMs: number;
  status: 'passed' | 'failed';
}

export interface MLExplanation {
  source: 'gemini' | 'local_fallback';
  source_label: string;
  model: string | null;
  summary: string;
  overfitting_check: string;
  precision_recall_note: string;
  imbalance_and_limits: string[];
}

export interface MLCompareResponse {
  runs: MLRunRecord[];
  comparable: boolean;
  warning: string | null;
  bestValidationRunId: string | null;
}

export interface MLTrainPayload {
  experimentName: string;
  modelName: MLModelId;
  trainPct: number;
  cvFolds: 3 | 5 | 10;
  randomSeed: number;
  classBalancing: boolean;
  notes: string;
  params: Record<string, number>;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${API_BASE}${url}`, init);
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const err = await resp.json();
      if (err?.detail) detail = String(err.detail);
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }
  return resp.json() as Promise<T>;
}

export const mlApi = {
  overview: () =>
    jsonFetch<{
      stats: MLOverviewStats;
      dataset: { version: string; totalRecords: number; scope: string };
      models: { id: MLModelId; label: string }[];
      gemini: { configured: boolean; model: string; provider: string };
    }>('/ml/overview'),
  datasetInfo: () => jsonFetch<Record<string, unknown>>('/ml/dataset/info'),
  listRuns: () => jsonFetch<{ runs: MLRunRecord[] }>('/ml/runs'),
  getRun: (runId: string) => jsonFetch<MLRunRecord>(`/ml/runs/${encodeURIComponent(runId)}`),
  startTrain: (payload: MLTrainPayload) =>
    jsonFetch<{ runId: string; status: string }>('/ml/train', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  cancelRun: (runId: string) =>
    jsonFetch<{ runId: string; cancelRequested: boolean }>(`/ml/runs/${encodeURIComponent(runId)}/cancel`, {
      method: 'POST',
    }),
  testRun: (runId: string) =>
    jsonFetch<MLRunRecord>(`/ml/runs/${encodeURIComponent(runId)}/test`, { method: 'POST' }),
  compareRuns: (runIds: string[]) =>
    jsonFetch<MLCompareResponse>('/ml/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runIds }),
    }),
  runValidationTests: (selectedIds?: string[]) =>
    jsonFetch<{
      results: MLValidationTestResult[];
      total: number;
      passed: number;
      failed: number;
      passRate: number;
    }>('/ml/validation-tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedIds: selectedIds ?? null }),
    }),
  explainRun: (runId: string) =>
    jsonFetch<MLExplanation>('/ml/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId }),
    }),
  fetchReport: async (kind: 'training' | 'eval' | 'history', runId?: string): Promise<string> => {
    const qs = runId ? `?runId=${encodeURIComponent(runId)}` : '';
    const resp = await fetch(`${API_BASE}/ml/reports/${kind}${qs}`);
    if (!resp.ok) throw new Error(`Failed to fetch report (HTTP ${resp.status})`);
    return resp.text();
  },
};

export function formatPct2(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return 'Not Evaluated';
  return `${(val * 100).toFixed(2)}%`;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
