import { beforeEach, describe, expect, it } from 'vitest';
import { useGeneticStore } from './useGeneticStore';

describe('useGeneticStore workflow state', () => {
  beforeEach(() => {
    useGeneticStore.setState({
      selectedFileIds: [],
      analysisStatus: 'idle',
      errorMessage: null,
      currentRun: null,
      history: [],
    });
  });

  it('starts in idle state with no error message or active run', () => {
    const state = useGeneticStore.getState();
    expect(state.analysisStatus).toBe('idle');
    expect(state.errorMessage).toBeNull();
    expect(state.currentRun).toBeNull();
  });

  it('transitions cleanly through processing -> completed and back to idle while preserving selection & history', () => {
    const store = useGeneticStore.getState();
    store.setSelectedFileIds(['file-1', 'file-2']);
    store.setAnalysisStatus('processing');
    expect(useGeneticStore.getState().analysisStatus).toBe('processing');

    store.setCurrentRun({
      analysisId: 'GA-TEST-1',
      generatedAt: '2026-12-19T00:00:00Z',
      selectedFileIds: ['file-1', 'file-2'],
      selectedFilesMeta: [],
      summary: {
        selectedFileCount: 2,
        totalRecords: 36,
        validRecords: 36,
        missingRecords: 0,
        invalidRecords: 0,
        duplicateRecords: 0,
        completenessPercent: 100,
        dateSpan: 'Jan 2023 – Dec 2025',
        yearDistribution: {},
        formatDistribution: {},
      },
      insights: {
        source: 'local_fallback',
        source_label: 'Local fallback',
        model: null,
        fallback_reason: null,
        executive_summary: '',
        data_quality: '',
        historical_coverage: '',
        consistency_observations: [],
        recommendations: [],
        limitations: [],
        software_improvements: [],
      },
    });
    store.setAnalysisStatus('completed');
    expect(useGeneticStore.getState().analysisStatus).toBe('completed');
    expect(useGeneticStore.getState().history).toHaveLength(1);

    store.resetWorkflowToIdle();
    expect(useGeneticStore.getState().analysisStatus).toBe('idle');
    expect(useGeneticStore.getState().errorMessage).toBeNull();
    expect(useGeneticStore.getState().selectedFileIds).toEqual(['file-1', 'file-2']);
    expect(useGeneticStore.getState().history).toHaveLength(1);
  });

  it('captures and clears error state cleanly', () => {
    const store = useGeneticStore.getState();
    store.setErrorMessage('Network failure');
    store.setAnalysisStatus('error');
    expect(useGeneticStore.getState().analysisStatus).toBe('error');
    expect(useGeneticStore.getState().errorMessage).toBe('Network failure');

    store.resetWorkflowToIdle();
    expect(useGeneticStore.getState().analysisStatus).toBe('idle');
    expect(useGeneticStore.getState().errorMessage).toBeNull();
  });
});
