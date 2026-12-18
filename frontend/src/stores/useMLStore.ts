import { create } from 'zustand';
import {
  MLCompareResponse,
  MLExplanation,
  MLModelId,
  MLOverviewStats,
  MLRunRecord,
  MLValidationTestResult,
} from '../services/mlApi';

export type MLTabId = 'train' | 'evaluate' | 'history' | 'compare';

export interface MLFormConfig {
  experimentName: string;
  modelName: MLModelId;
  trainPct: number;
  cvFolds: 3 | 5 | 10;
  randomSeed: number;
  classBalancing: boolean;
  notes: string;
  params: Record<string, number>;
}

export const DEFAULT_MODEL_PARAMS: Record<MLModelId, Record<string, number>> = {
  logistic_regression: { C: 1.0, max_iter: 400 },
  decision_tree: { max_depth: 6, min_samples_split: 10 },
  random_forest: { n_estimators: 100, max_depth: 10 },
  sgd_classifier: { alpha: 0.001, max_iter: 25 },
};

interface MLStoreState {
  activeTab: MLTabId;
  setActiveTab: (tab: MLTabId) => void;

  overview: MLOverviewStats | null;
  setOverview: (stats: MLOverviewStats) => void;

  geminiConfigured: boolean;
  geminiModel: string;
  setGeminiInfo: (configured: boolean, model: string) => void;

  runs: MLRunRecord[];
  setRuns: (runs: MLRunRecord[]) => void;

  selectedRunId: string | null;
  activeRun: MLRunRecord | null;
  setSelectedRunId: (id: string | null) => void;
  setActiveRun: (run: MLRunRecord | null) => void;

  compareIds: string[];
  toggleCompareId: (id: string) => void;
  setCompareIds: (ids: string[]) => void;
  compareResult: MLCompareResponse | null;
  setCompareResult: (res: MLCompareResponse | null) => void;

  validationResults: MLValidationTestResult[];
  setValidationResults: (res: MLValidationTestResult[]) => void;

  explanation: MLExplanation | null;
  setExplanation: (exp: MLExplanation | null) => void;

  config: MLFormConfig;
  updateConfig: (patch: Partial<MLFormConfig>) => void;
  setModelName: (model: MLModelId) => void;
  setParam: (key: string, value: number) => void;
  resetNewExperiment: (nextIndex: number) => void;
}

export const useMLStore = create<MLStoreState>((set) => ({
  activeTab: 'train',
  setActiveTab: (activeTab) => set({ activeTab }),

  overview: null,
  setOverview: (overview) => set({ overview }),

  geminiConfigured: false,
  geminiModel: 'gemini-3.5-flash-lite',
  setGeminiInfo: (geminiConfigured, geminiModel) => set({ geminiConfigured, geminiModel }),

  runs: [],
  setRuns: (runs) => set({ runs }),

  selectedRunId: null,
  activeRun: null,
  setSelectedRunId: (selectedRunId) => set({ selectedRunId }),
  setActiveRun: (activeRun) =>
    set({ activeRun, selectedRunId: activeRun ? activeRun.runId : null }),

  compareIds: [],
  toggleCompareId: (id) =>
    set((s) => {
      if (s.compareIds.includes(id)) {
        return { compareIds: s.compareIds.filter((x) => x !== id) };
      }
      if (s.compareIds.length >= 4) return s;
      return { compareIds: [...s.compareIds, id] };
    }),
  setCompareIds: (compareIds) => set({ compareIds }),
  compareResult: null,
  setCompareResult: (compareResult) => set({ compareResult }),

  validationResults: [],
  setValidationResults: (validationResults) => set({ validationResults }),

  explanation: null,
  setExplanation: (explanation) => set({ explanation }),

  config: {
    experimentName: 'Experiment 001',
    modelName: 'logistic_regression',
    trainPct: 73,
    cvFolds: 5,
    randomSeed: 42,
    classBalancing: false,
    notes: '',
    params: { ...DEFAULT_MODEL_PARAMS.logistic_regression },
  },
  updateConfig: (patch) => set((s) => ({ config: { ...s.config, ...patch } })),
  setModelName: (modelName) =>
    set((s) => ({
      config: { ...s.config, modelName, params: { ...DEFAULT_MODEL_PARAMS[modelName] } },
    })),
  setParam: (key, value) =>
    set((s) => ({
      config: { ...s.config, params: { ...s.config.params, [key]: value } },
    })),
  resetNewExperiment: (nextIndex) =>
    set({
      activeTab: 'train',
      config: {
        experimentName: `Experiment ${String(nextIndex).padStart(3, '0')}`,
        modelName: 'logistic_regression',
        trainPct: 73,
        cvFolds: 5,
        randomSeed: 42,
        classBalancing: false,
        notes: '',
        params: { ...DEFAULT_MODEL_PARAMS.logistic_regression },
      },
    }),
}));
