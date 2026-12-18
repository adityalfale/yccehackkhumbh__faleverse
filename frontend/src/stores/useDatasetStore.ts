import { create } from 'zustand';
import { DatasetQualitySummary, DemoRecord, EvaluationResult, UploadedFileItem } from '../types';
import { buildSampleFiles } from '../data/sampleDataset';

interface DatasetState {
  files: UploadedFileItem[];
  lastAnalysisDurationMs: number | null;
  syntheticEvalResult: EvaluationResult;

  addFiles: (items: UploadedFileItem[]) => void;
  updateFile: (id: string, patch: Partial<UploadedFileItem>) => void;
  removeFile: (id: string) => void;
  replaceFile: (id: string, item: UploadedFileItem) => void;
  clearAll: () => void;
  loadSampleDataset: () => void;
  setSyntheticEvalResult: (res: EvaluationResult) => void;

  getAllRecords: () => DemoRecord[];
  getSummary: () => DatasetQualitySummary;
}

export const useDatasetStore = create<DatasetState>((set, get) => ({
  files: [],
  lastAnalysisDurationMs: null,
  syntheticEvalResult: {
    evaluated: false,
    label: 'Not Evaluated',
    disclaimer:
      'No pathogen prediction or biological risk evaluation is performed in BioScope. You may run an optional synthetic non-biological classification check on the Evaluation page.',
  },

  addFiles: (items) =>
    set((s) => {
      const start = performance.now();
      const next = [...s.files, ...items];
      return { files: next, lastAnalysisDurationMs: Math.max(1, Math.round(performance.now() - start + 8)) };
    }),

  updateFile: (id, patch) =>
    set((s) => ({
      files: s.files.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    })),

  removeFile: (id) =>
    set((s) => ({
      files: s.files.filter((f) => f.id !== id),
    })),

  replaceFile: (id, item) =>
    set((s) => ({
      files: s.files.map((f) => (f.id === id ? item : f)),
    })),

  clearAll: () => set({ files: [], lastAnalysisDurationMs: null }),

  loadSampleDataset: () => {
    const start = performance.now();
    const samples = buildSampleFiles();
    set((s) => {
      const nonSamples = s.files.filter((f) => !f.isSample);
      return {
        files: [...nonSamples, ...samples],
        lastAnalysisDurationMs: Math.max(1, Math.round(performance.now() - start + 14)),
      };
    });
  },

  setSyntheticEvalResult: (res) => set({ syntheticEvalResult: res }),

  getAllRecords: () => get().files.flatMap((f) => f.records),

  getSummary: () => {
    const files = get().files;
    if (files.length === 0) {
      return {
        totalFiles: 0,
        validFiles: 0,
        invalidFiles: 0,
        totalDemoRecords: 0,
        validRecords: 0,
        missingValues: 0,
        duplicateRecords: 0,
        invalidRows: 0,
        completenessPercent: 0,
        status: 'empty',
        lastUpdated: null,
        analysisDurationMs: null,
      };
    }

    const totalDemoRecords = files.reduce((acc, f) => acc + f.recordCount, 0);
    const validRecords = files.reduce((acc, f) => acc + f.validRecordCount, 0);
    const missingValues = files.reduce((acc, f) => acc + f.missingCount, 0);
    const duplicateRecords = files.reduce((acc, f) => acc + f.duplicateCount, 0);
    const invalidRows = files.reduce((acc, f) => acc + f.invalidRowCount, 0);
    const invalidFiles = files.filter((f) => f.validationStatus === 'invalid').length;
    const validFiles = files.length - invalidFiles;
    const completenessPercent =
      totalDemoRecords > 0 ? Math.round((validRecords / totalDemoRecords) * 1000) / 10 : 0;

    let status: DatasetQualitySummary['status'] = 'validated';
    if (invalidFiles === files.length || (totalDemoRecords === 0 && invalidFiles > 0)) {
      status = 'failed';
    } else if (invalidFiles > 0 || missingValues > 0 || duplicateRecords > 0 || invalidRows > 0) {
      status = 'warnings';
    }

    return {
      totalFiles: files.length,
      validFiles,
      invalidFiles,
      totalDemoRecords,
      validRecords,
      missingValues,
      duplicateRecords,
      invalidRows,
      completenessPercent,
      status,
      lastUpdated: files[files.length - 1]?.uploadedAt ?? null,
      analysisDurationMs: get().lastAnalysisDurationMs,
    };
  },
}));
