import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  Plus,
  GitCompareArrows,
  Download,
  History,
  Play,
  AlertCircle,
  FlaskConical,
  Database,
  CheckCircle2,
  Clock,
  Target,
  Award,
} from 'lucide-react';
import {
  MLRunRecord,
  formatDuration,
  formatPct2,
  mlApi,
  triggerTextDownload,
} from '../services/mlApi';
import { MLTabId, useMLStore } from '../stores/useMLStore';
import { ExperimentConfiguration } from '../components/ml/ExperimentConfiguration';
import { TrainingMonitor } from '../components/ml/TrainingMonitor';
import { TrainingCharts } from '../components/ml/TrainingCharts';
import { PerformanceGauges } from '../components/ml/PerformanceGauges';
import { ConfusionMatrix } from '../components/ml/ConfusionMatrix';
import { CurvesPanel } from '../components/ml/CurvesPanel';
import { ValidationTestsPanel } from '../components/ml/ValidationTestsPanel';
import { ExperimentHistoryPanel } from '../components/ml/ExperimentHistoryPanel';
import { RunComparisonPanel } from '../components/ml/RunComparisonPanel';
import { AIExplanationCard } from '../components/ml/AIExplanationCard';
import { MarkdownReportExport } from '../components/ml/MarkdownReportExport';

const TABS: { id: MLTabId; label: string }[] = [
  { id: 'train', label: 'Train Model' },
  { id: 'evaluate', label: 'Test & Evaluate' },
  { id: 'history', label: 'Experiment History' },
  { id: 'compare', label: 'Compare Models' },
];

export const ModelTrainingPage: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    overview,
    setOverview,
    geminiConfigured,
    geminiModel,
    setGeminiInfo,
    runs,
    setRuns,
    activeRun,
    setActiveRun,
    compareIds,
    toggleCompareId,
    compareResult,
    setCompareResult,
    validationResults,
    setValidationResults,
    explanation,
    setExplanation,
    config,
    updateConfig,
    setModelName,
    resetNewExperiment,
  } = useMLStore();

  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const pollRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [ov, list] = await Promise.all([mlApi.overview(), mlApi.listRuns()]);
      setBackendOnline(true);
      setOverview(ov.stats);
      setGeminiInfo(ov.gemini.configured, ov.gemini.model);
      setRuns(list.runs);
      setGlobalError(null);
      return list.runs;
    } catch (e) {
      setBackendOnline(false);
      setGlobalError(e instanceof Error ? e.message : 'Unable to reach ML backend API.');
      return [];
    }
  }, [setOverview, setGeminiInfo, setRuns]);

  const loadRunDetail = useCallback(
    async (runId: string) => {
      try {
        const detail = await mlApi.getRun(runId);
        setActiveRun(detail);
        setExplanation(null);
        return detail;
      } catch (e) {
        setGlobalError(e instanceof Error ? e.message : 'Unable to load experiment detail.');
        return null;
      }
    },
    [setActiveRun, setExplanation],
  );

  useEffect(() => {
    let mounted = true;
    refreshData().then((loadedRuns) => {
      if (!mounted) return;
      if (!activeRun && loadedRuns.length > 0) {
        loadRunDetail(loadedRuns[0].runId);
      }
    });
    return () => {
      mounted = false;
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isTraining =
    activeRun?.status === 'preparing' ||
    activeRun?.status === 'training' ||
    activeRun?.status === 'validating';

  const pollRun = useCallback(
    (runId: string) => {
      stopPolling();
      pollRef.current = window.setInterval(async () => {
        try {
          const detail = await mlApi.getRun(runId);
          setActiveRun(detail);
          if (detail.status === 'completed' || detail.status === 'failed' || detail.status === 'cancelled') {
            stopPolling();
            await refreshData();
          }
        } catch {
          stopPolling();
        }
      }, 300);
    },
    [refreshData, setActiveRun, stopPolling],
  );

  const handleStartTraining = async () => {
    if (isTraining) return;
    setGlobalError(null);
    setExplanation(null);
    try {
      const { runId, status } = await mlApi.startTrain({
        experimentName: config.experimentName.trim(),
        modelName: config.modelName,
        trainPct: config.trainPct,
        cvFolds: config.cvFolds,
        randomSeed: config.randomSeed,
        classBalancing: config.classBalancing,
        notes: config.notes,
        params: config.params,
      });
      const initial = await mlApi.getRun(runId);
      setActiveRun(initial);
      if (status === 'completed' || status === 'failed' || status === 'cancelled') {
        await refreshData();
      } else {
        pollRun(runId);
      }
    } catch (e) {
      setGlobalError(e instanceof Error ? e.message : 'Failed to start training.');
    }
  };

  const handleCancelTraining = async () => {
    if (!activeRun) return;
    try {
      await mlApi.cancelRun(activeRun.runId);
    } catch {
      // ignore if already ended
    }
  };

  const handleRunFinalTest = async (runId?: string) => {
    const targetId = runId ?? activeRun?.runId;
    if (!targetId || isTesting) return;
    setIsTesting(true);
    setGlobalError(null);
    try {
      const updated = await mlApi.testRun(targetId);
      setActiveRun(updated);
      setExplanation(null);
      await refreshData();
    } catch (e) {
      setGlobalError(e instanceof Error ? e.message : 'Failed to evaluate model.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleDuplicateConfig = (run: MLRunRecord) => {
    setModelName(run.modelName);
    const numParams: Record<string, number> = {};
    Object.entries(run.params).forEach(([k, v]) => {
      if (typeof v === 'number') numParams[k] = v;
    });
    updateConfig({
      experimentName: `${run.experimentName} Copy`,
      trainPct: run.trainPct,
      cvFolds: (run.cvFolds === 3 || run.cvFolds === 10 ? run.cvFolds : 5) as 3 | 5 | 10,
      randomSeed: run.randomSeed,
      classBalancing: run.classBalancing,
      notes: run.notes,
      params: numParams,
    });
    setActiveTab('train');
  };

  const handleExportHistory = async () => {
    try {
      const md = await mlApi.fetchReport('history');
      triggerTextDownload('EXPERIMENT_HISTORY.md', md);
    } catch (e) {
      setGlobalError(e instanceof Error ? e.message : 'Unable to export report.');
    }
  };

  const completedRuns = runs.filter((r) => r.status === 'completed');
  const latestEval = activeRun?.latestEvaluation ?? null;
  const totalRecords = overview?.datasetRecords ?? 3000;

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#0B716D]">
            <span>PAGE 05 · MACHINE LEARNING WORKSPACE</span>
            <span className="px-2 py-0.5 rounded bg-[#DDF4EE] text-[#075451] text-[10px] normal-case font-semibold">
              Synthetic Data Quality Classification
            </span>
          </div>
          <h2 className="font-heading font-bold text-2xl text-[#172B34] flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-[#0B716D]" />
            Test and Train Model
          </h2>
          <p className="text-xs text-[#71818B] max-w-2xl">
            Configure experiments, train demonstration models, evaluate performance and compare
            historical results on an independent non-biological benchmark.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[10.5px] ${
              backendOnline
                ? 'bg-[#F4FBF8] border-[#BFE3DC] text-[#075451]'
                : 'bg-[#FCF5E6] border-[#EFD7A7] text-[#8C5E14]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-[#0B716D]' : 'bg-[#D89A38]'}`} />
            {backendOnline === null ? 'Connecting...' : backendOnline ? 'Backend Online' : 'Backend Offline'}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-white font-mono text-[10.5px] text-[#5B6B73]">
            {geminiConfigured ? `Gemini (${geminiModel})` : 'Local Explanation'}
          </span>
          <button
            type="button"
            onClick={() => resetNewExperiment((overview?.totalExperiments ?? runs.length) + 1)}
            className="px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#0B716D]" /> New Experiment
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compare')}
            className="px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] font-medium inline-flex items-center gap-1.5"
          >
            <GitCompareArrows className="w-3.5 h-3.5 text-[#0B716D]" /> Compare Runs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] font-medium inline-flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5 text-[#0B716D]" /> Training History
          </button>
          <button
            type="button"
            onClick={handleExportHistory}
            className="px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
      </div>

      {globalError && (
        <div className="p-3.5 rounded-lg bg-[#FBECEC] border border-[#ECC2C2] text-[#9E2E2E] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {/* 6 PERSISTENT OVERVIEW STAT CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard icon={FlaskConical} label="Total Experiments" value={String(overview?.totalExperiments ?? 0)} accent="text-[#0B716D]" />
        <StatCard icon={Database} label="Training Runs" value={String(overview?.trainingRuns ?? 0)} accent="text-[#075451]" />
        <StatCard
          icon={CheckCircle2}
          label="Testing Runs"
          value={String(overview?.testingRuns ?? 0)}
          sub={`${overview?.independentTestSets ?? 0} independent split(s)`}
          accent="text-[#4776C7]"
        />
        <StatCard
          icon={Target}
          label="Latest Test Accuracy"
          value={formatPct2(overview?.latestTestAccuracy)}
          sub={overview?.latestTestRunId ?? undefined}
          accent="text-[#4776C7]"
        />
        <StatCard
          icon={Award}
          label="Best Validation Score"
          value={formatPct2(overview?.bestValidationScore)}
          sub={overview?.bestValidationRunId ?? undefined}
          accent="text-[#7068BC]"
        />
        <StatCard
          icon={Clock}
          label="Total Training Time"
          value={overview ? formatDuration(overview.totalTrainingTimeMs) : '0 ms'}
          accent="text-[#D89A38]"
        />
      </div>

      {/* 4 INTERNAL TABS */}
      <div className="flex gap-1.5 border-b border-[#E1E7EA] overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'border-[#0B716D] text-[#0B716D]'
                : 'border-transparent text-[#71818B] hover:text-[#172B34]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TRAIN MODEL */}
      {activeTab === 'train' && (
        <div className="space-y-5">
          <ExperimentConfiguration
            totalRecords={totalRecords}
            isTraining={Boolean(isTraining)}
            onStartTraining={handleStartTraining}
          />
          <TrainingMonitor run={activeRun} onCancel={handleCancelTraining} />
          {activeRun && activeRun.status === 'completed' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F4FBF8] border border-[#BFE3DC] px-4 py-3 text-xs">
                <span className="text-[#075451]">
                  <strong>{activeRun.runId}</strong> finished training ({formatPct2(activeRun.valAccuracyMean)} mean CV). Run held-out evaluation against the isolated test partition.
                </span>
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={async () => {
                    await handleRunFinalTest(activeRun.runId);
                    setActiveTab('evaluate');
                  }}
                  className="px-4 py-1.5 rounded bg-[#0B716D] hover:bg-[#075451] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> {isTesting ? 'Evaluating...' : 'Run Final Test'}
                </button>
              </div>
              <TrainingCharts run={activeRun} />
            </>
          )}
        </div>
      )}

      {/* TAB 2: TEST & EVALUATE */}
      {activeTab === 'evaluate' && (
        <div className="space-y-5">
          <section className="rounded-xl bg-white border border-[#E1E7EA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="font-mono text-[10px] uppercase text-[#71818B]">Completed Model:</label>
              <select
                value={activeRun?.runId ?? ''}
                onChange={(e) => e.target.value && loadRunDetail(e.target.value)}
                className="px-3 py-1.5 rounded-md border border-[#DCE3E6] bg-white text-xs text-[#172B34]"
              >
                {completedRuns.length === 0 && <option value="">No completed runs yet</option>}
                {completedRuns.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.runId} — {r.experimentName} ({r.modelLabel}, {r.trainPct}/{r.testPct})
                  </option>
                ))}
              </select>
              {latestEval?.isRepeated && (
                <span className="px-2 py-0.5 rounded bg-[#FCF5E6] border border-[#EFD7A7] text-[#8C5E14] font-mono text-[10px]">
                  Repeated evaluation on same test split
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={!activeRun || activeRun.status !== 'completed' || isTesting}
              onClick={() => handleRunFinalTest()}
              className="px-4 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> {isTesting ? 'Evaluating...' : 'Run Final Test'}
            </button>
          </section>

          {activeRun && activeRun.status === 'completed' ? (
            <>
              <PerformanceGauges run={activeRun} />
              {latestEval ? (
                <>
                  <ConfusionMatrix evaluation={latestEval} />
                  <CurvesPanel evaluation={latestEval} />
                </>
              ) : (
                <div className="p-6 rounded-xl bg-white border border-dashed border-[#CBD5DA] text-center text-xs text-[#71818B]">
                  Click <strong>Run Final Test</strong> to evaluate <strong>{activeRun.runId}</strong> against its isolated held-out test partition and generate the Confusion Matrix, ROC curve, and Precision-Recall curve.
                </div>
              )}
              <AIExplanationCard
                runId={activeRun.runId}
                explanation={explanation}
                onExplanation={setExplanation}
              />
              <MarkdownReportExport runId={activeRun.runId} />
            </>
          ) : (
            <div className="p-8 rounded-xl bg-white border border-dashed border-[#CBD5DA] text-center text-xs text-[#71818B]">
              No completed model selected yet. Train a model in the <strong>Train Model</strong> tab first.
            </div>
          )}

          <ValidationTestsPanel results={validationResults} onResults={setValidationResults} />
        </div>
      )}

      {/* TAB 3: EXPERIMENT HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <ExperimentHistoryPanel
            runs={runs}
            compareIds={compareIds}
            onViewRun={async (id) => {
              await loadRunDetail(id);
              setActiveTab('evaluate');
            }}
            onToggleCompare={toggleCompareId}
            onDuplicateConfig={handleDuplicateConfig}
            onDownloadReport={async (id) => {
              const md = await mlApi.fetchReport('eval', id);
              triggerTextDownload(`${id}_EVAL_REPORT.md`, md);
            }}
            onOpenCompareTab={() => setActiveTab('compare')}
          />
          <MarkdownReportExport runId={activeRun?.runId ?? null} />
        </div>
      )}

      {/* TAB 4: COMPARE MODELS */}
      {activeTab === 'compare' && (
        <RunComparisonPanel
          runs={runs}
          compareIds={compareIds}
          onToggleCompare={toggleCompareId}
          compareResult={compareResult}
          onResult={setCompareResult}
        />
      )}
    </div>
  );
};

const StatCard: React.FC<{
  icon: React.FC<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  accent: string;
}> = ({ icon: Icon, label, value, sub, accent }) => (
  <div className="rounded-xl bg-white border border-[#E1E7EA] p-3.5 flex flex-col justify-between gap-1.5">
    <div className="flex items-center justify-between gap-1">
      <span className="text-[10px] font-mono uppercase text-[#71818B] leading-tight">{label}</span>
      <Icon className={`w-3.5 h-3.5 shrink-0 ${accent}`} />
    </div>
    <div className="font-mono font-bold text-lg text-[#172B34] tabular-nums truncate">{value}</div>
    {sub && <div className="text-[9.5px] font-mono text-[#71818B] truncate">{sub}</div>}
  </div>
);
