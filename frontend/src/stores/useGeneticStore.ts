import { create } from 'zustand';
import type { FastaQualityReport } from '../services/fastaQualityApi';

export interface GeneticSummaryMetrics {
  selectedFileCount: number;
  totalRecords: number;
  validRecords: number;
  missingRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  completenessPercent: number;
  dateSpan: string;
  yearDistribution: Record<string, number>;
  formatDistribution: Record<string, number>;
}

export interface GeneticInsightsData {
  source: 'gemini' | 'local_fallback';
  source_label: string;
  model: string | null;
  fallback_reason: string | null;
  executive_summary: string;
  data_quality: string;
  historical_coverage: string;
  consistency_observations: string[];
  recommendations: string[];
  limitations: string[];
  software_improvements: string[];
}

export interface ValidationConfusionMetrics {
  evaluated: boolean;
  label: string;
  total: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
}

export type TestStatus = 'passed' | 'failed' | 'warning' | 'not_run' | 'running';

export interface SoftwareTestCase {
  id: string;
  name: string;
  expected: string;
  actual: string;
  status: TestStatus;
  durationMs: number | null;
  kind: 'automated' | 'manual_hardware';
  details: string;
  expectedFlag?: boolean; // Ground truth for confusion matrix calculation
}

export interface GeneticAnalysisRun {
  analysisId: string;
  generatedAt: string;
  selectedFileIds: string[];
  selectedFilesMeta: {
    id: string;
    name: string;
    type: string;
    size: number;
    recordCount: number;
    validationStatus: string;
  }[];
  summary: GeneticSummaryMetrics;
  insights: GeneticInsightsData;
  fastaQuality?: FastaQualityReport | null;
}

export type GeneticAnalysisStatus = 'idle' | 'processing' | 'completed' | 'error';

interface GeneticStoreState {
  selectedFileIds: string[];
  setSelectedFileIds: (ids: string[]) => void;
  toggleFileId: (id: string) => void;

  analysisStatus: GeneticAnalysisStatus;
  setAnalysisStatus: (status: GeneticAnalysisStatus) => void;
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  resetWorkflowToIdle: () => void;

  aiStatus: { checked: boolean; configured: boolean; model: string; provider: 'gemini' | 'local_fallback' };
  setAiStatus: (s: GeneticStoreState['aiStatus']) => void;

  currentRun: GeneticAnalysisRun | null;
  history: GeneticAnalysisRun[];
  setCurrentRun: (run: GeneticAnalysisRun) => void;

  testCases: SoftwareTestCase[];
  setTestCases: (tcs: SoftwareTestCase[]) => void;
  updateTestCase: (id: string, patch: Partial<SoftwareTestCase>) => void;

  validationMetrics: ValidationConfusionMetrics;
  setValidationMetrics: (m: ValidationConfusionMetrics) => void;

  miniSelectedOrgan: 'brain' | 'lungs';
  setMiniSelectedOrgan: (o: 'brain' | 'lungs') => void;

  lastScrollY: number;
  setLastScrollY: (y: number) => void;
}

export const INITIAL_TEST_CASES: SoftwareTestCase[] = [
  { id: 'TC-001', name: 'Valid JSON file', expected: 'File accepted as valid', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: false, details: 'Tests valid JSON array containing complete demonstration fields.' },
  { id: 'TC-002', name: 'Malformed JSON file', expected: 'Appropriate validation error', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests broken JSON syntax handling without crashing.' },
  { id: 'TC-003', name: 'Empty file', expected: 'File rejected with meaningful error', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests 0-byte upload rejection.' },
  { id: 'TC-004', name: 'Unsupported file extension', expected: 'Unsupported/prohibited format message', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests rejection of .pkl checkpoint upload.' },
  { id: 'TC-005', name: 'Duplicate record identifiers', expected: 'Duplicate records flagged', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests duplicate record_id detection within one batch.' },
  { id: 'TC-006', name: 'Missing required metadata', expected: 'Missing fields reported', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests explicit null collection_year detection.' },
  { id: 'TC-007', name: 'Invalid calendar date', expected: 'Date flagged or not assigned 2026', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests invalid month/year string (2024-13) handling.' },
  { id: 'TC-008', name: 'Multiple file selection', expected: 'All supported files retained', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Tests retaining multiple parsed demonstration files simultaneously.' },
  { id: 'TC-009', name: 'Repeated file upload', expected: 'Duplicate upload warning', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Tests duplicate detection against previously loaded record IDs.' },
  { id: 'TC-010', name: 'Historical year preservation', expected: 'Existing historical dates preserved', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: false, details: 'Verifies 2023–2025 FASTA dates never get replaced with current year.' },
  { id: 'TC-011', name: 'Large synthetic dataset', expected: 'Responsive parsing (< 500 ms)', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Parses 250 synthetic FASTA demonstration records and measures duration.' },
  { id: 'TC-012', name: 'Mixed valid and invalid records', expected: 'Accurate per-record classification', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', expectedFlag: true, details: 'Verifies valid, duplicate, missing, and invalid rows count accurately.' },
  { id: 'TC-013', name: 'Empty dataset selection', expected: 'Analysis blocked when 0 files selected', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Verifies guard condition prevents running analysis on empty selection.' },
  { id: 'TC-014', name: 'Gemini API unavailable', expected: 'Labeled local summary fallback', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Verifies fallback carries explicit "Local statistical summary" label.' },
  { id: 'TC-015', name: 'Markdown report generation', expected: 'Valid .md structure with required headings', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Verifies GENETIC_ANALYSIS_REPORT.md & EVAL_REPORT.md section headers.' },
  { id: 'TC-016', name: 'Mobile responsive layout', expected: 'No horizontal overflow on 360px width', actual: 'Manual / visual check', status: 'not_run', durationMs: null, kind: 'manual_hardware', details: 'Requires mobile viewport or Realme 10 Pro 5G inspection.' },
  { id: 'TC-017', name: 'Comparison viewer synchronization', expected: 'Both 3D cameras stay synchronized', actual: 'Not executed', status: 'not_run', durationMs: null, kind: 'automated', details: 'Verifies shared camera state synchronization toggle contract.' },
  { id: 'TC-018', name: 'VR navigation', expected: 'Selected organ opens in /explorer', actual: 'Manual / headset check', status: 'not_run', durationMs: null, kind: 'manual_hardware', details: 'Requires physical Irusu Play VR headset & HTTPS gyroscope check.' },
];

export const EMPTY_VALIDATION_METRICS: ValidationConfusionMetrics = {
  evaluated: false,
  label: 'Not Evaluated',
  total: 0,
  tp: 0,
  fp: 0,
  fn: 0,
  tn: 0,
  accuracy: null,
  precision: null,
  recall: null,
  f1: null,
};

export const useGeneticStore = create<GeneticStoreState>((set) => ({
  selectedFileIds: [],
  setSelectedFileIds: (ids) => set({ selectedFileIds: ids }),
  toggleFileId: (id) =>
    set((s) => ({
      selectedFileIds: s.selectedFileIds.includes(id)
        ? s.selectedFileIds.filter((x) => x !== id)
        : [...s.selectedFileIds, id],
    })),

  aiStatus: { checked: false, configured: false, model: 'gemini-3.5-flash-lite', provider: 'local_fallback' },
  setAiStatus: (aiStatus) => set({ aiStatus }),

  analysisStatus: 'idle',
  setAnalysisStatus: (analysisStatus) => set({ analysisStatus }),
  errorMessage: null,
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  resetWorkflowToIdle: () => set({ analysisStatus: 'idle', errorMessage: null }),

  currentRun: null,
  history: [],
  setCurrentRun: (run) =>
    set((s) => ({
      currentRun: run,
      history: [run, ...s.history.filter((h) => h.analysisId !== run.analysisId)].slice(0, 12),
    })),

  testCases: INITIAL_TEST_CASES,
  setTestCases: (testCases) => set({ testCases }),
  updateTestCase: (id, patch) =>
    set((s) => ({
      testCases: s.testCases.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)),
    })),

  validationMetrics: EMPTY_VALIDATION_METRICS,
  setValidationMetrics: (validationMetrics) => set({ validationMetrics }),

  miniSelectedOrgan: 'brain',
  setMiniSelectedOrgan: (miniSelectedOrgan) => set({ miniSelectedOrgan }),

  lastScrollY: 0,
  setLastScrollY: (lastScrollY) => set({ lastScrollY }),
}));
