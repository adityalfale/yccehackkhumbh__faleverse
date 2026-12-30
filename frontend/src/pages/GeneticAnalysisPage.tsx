import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Dna,
  Database,
  History,
  Download,
  UploadCloud,
  X,
  ShieldCheck,
  AlertCircle,
  Check,
  RotateCcw,
  FolderSync,
} from 'lucide-react';
import { useDatasetStore } from '../stores/useDatasetStore';
import {
  GeneticAnalysisRun,
  GeneticInsightsData,
  useGeneticStore,
} from '../stores/useGeneticStore';
import {
  buildEvalReportMarkdown,
  buildGeneticReportMarkdown,
  buildGeneticSummary,
  buildLocalFallbackInsights,
  computeMetricsFromTests,
  executeSoftwareTestCase,
} from '../services/geneticTestRunner';
import { formatDateSpan } from '../components/analysis/analysisUtils';
import { DNAProcessingPanel } from '../components/genetic/DNAProcessingPanel';
import { ScientificOverviewCards } from '../components/genetic/ScientificOverviewCards';
import { GeneticVariationExplorer } from '../components/genetic/GeneticVariationExplorer';
import { MolecularComparison } from '../components/genetic/MolecularComparison';
import { ConservationHeatmap } from '../components/genetic/ConservationHeatmap';
import { ConservedVaccineEducation } from '../components/genetic/ConservedVaccineEducation';
import { AIScientificInsights } from '../components/genetic/AIScientificInsights';
import { MiniAnatomyViewer } from '../components/genetic/MiniAnatomyViewer';
import { EvidenceStatusPanel } from '../components/genetic/EvidenceStatusPanel';
import { ValidationPerformanceSection } from '../components/genetic/ValidationPerformanceSection';
import { SoftwareTestCases } from '../components/genetic/SoftwareTestCases';
import { MarkdownReportPreview } from '../components/genetic/MarkdownReportPreview';
import { ProteinStructureExplorer } from '../components/protein/ProteinStructureExplorer';
import { FastaQualityPanel } from '../components/analysis/FastaQualityPanel';
import {
  FastaQualityReport,
  runBackendFastaQualityAnalysis,
} from '../services/fastaQualityApi';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

const SECTION_LINKS = [
  { id: 'ga-overview', label: 'Overview' },
  { id: 'ga-variation', label: 'Variation' },
  { id: 'ga-compare', label: '3D Compare' },
  { id: 'ga-conservation', label: 'Conservation' },
  { id: 'ga-vaccines', label: 'Vaccines' },
  { id: 'ga-ai', label: 'AI & Organs' },
  { id: 'ga-evidence', label: 'Evidence' },
  { id: 'ga-testing', label: 'Testing' },
  { id: 'ga-reports', label: 'Reports' },
  { id: 'ga-protein-explorer', label: 'Protein 3D' },
];

export const GeneticAnalysisPage: React.FC = () => {
  const navigate = useNavigate();
  const { files } = useDatasetStore();
  const {
    selectedFileIds,
    setSelectedFileIds,
    toggleFileId,
    analysisStatus,
    setAnalysisStatus,
    errorMessage,
    setErrorMessage,
    resetWorkflowToIdle,
    aiStatus,
    setAiStatus,
    currentRun,
    history,
    setCurrentRun,
    testCases,
    setTestCases,
    updateTestCase,
    validationMetrics,
    setValidationMetrics,
    lastScrollY,
    setLastScrollY,
  } = useGeneticStore();

  const eligibleFiles = useMemo(
    () => files.filter((f) => f.type !== 'unsupported' && f.validationStatus !== 'invalid'),
    [files],
  );

  useEffect(() => {
    if (eligibleFiles.length > 0 && selectedFileIds.length === 0 && analysisStatus === 'idle') {
      setSelectedFileIds(eligibleFiles.map((f) => f.id));
    }
  }, [eligibleFiles, selectedFileIds.length, analysisStatus, setSelectedFileIds]);

  useEffect(() => {
    if (analysisStatus === 'completed' && lastScrollY > 0) {
      window.setTimeout(() => window.scrollTo(0, lastScrollY), 40);
    }
    return () => setLastScrollY(window.scrollY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/genetic-analysis/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) {
          setAiStatus({
            checked: true,
            configured: Boolean(d.configured),
            model: d.model || 'gemini-3.5-flash-lite',
            provider: d.configured ? 'gemini' : 'local_fallback',
          });
        } else if (active) {
          setAiStatus({ checked: true, configured: false, model: 'gemini-3.5-flash-lite', provider: 'local_fallback' });
        }
      })
      .catch(() => {
        if (active) {
          setAiStatus({ checked: true, configured: false, model: 'gemini-3.5-flash-lite', provider: 'local_fallback' });
        }
      });
    return () => {
      active = false;
    };
  }, [setAiStatus]);

  const [statusMessage, setStatusMessage] = useState('Preparing analysis workflow');
  const [backendReady, setBackendReady] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const runTokenRef = useRef(0);
  const processingRef = useRef<HTMLDivElement>(null);
  const resultsStartRef = useRef<HTMLDivElement>(null);

  const isProcessing = analysisStatus === 'processing';
  const isCompleted = analysisStatus === 'completed' && Boolean(currentRun);
  const isError = analysisStatus === 'error';

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
    };
  }, []);

  const selectedFiles = useMemo(
    () => eligibleFiles.filter((f) => selectedFileIds.includes(f.id)),
    [eligibleFiles, selectedFileIds],
  );
  const selectedSpan = useMemo(
    () => formatDateSpan(selectedFiles.flatMap((f) => f.records)),
    [selectedFiles],
  );
  const selectedRecordCount = useMemo(
    () => selectedFiles.reduce((acc, f) => acc + f.recordCount, 0),
    [selectedFiles],
  );

  const finalizeAnalysis = (run: GeneticAnalysisRun, token: number) => {
    if (token !== runTokenRef.current) return;
    setCurrentRun(run);
    setBackendReady(true);
    setAnalysisStatus('completed');
    setErrorMessage(null);
    setStatusMessage('Analysis Complete');
    window.setTimeout(() => {
      resultsStartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const fetchSanitizedInsights = async (
    summary: ReturnType<typeof buildGeneticSummary>,
    filesMeta: GeneticAnalysisRun['selectedFilesMeta'],
  ): Promise<{ analysisId: string; insights: GeneticInsightsData }> => {
    try {
      const resp = await fetch(`${API_BASE}/genetic-analysis/insights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary, selectedFiles: filesMeta }),
      });
      if (resp.ok) {
        const data = await resp.json();
        return {
          analysisId: data.analysisId || `GA-${Date.now().toString(36).toUpperCase()}`,
          insights: data.insights,
        };
      }
    } catch {
      // Honest local fallback
    }
    return {
      analysisId: `GA-EDU-${Date.now().toString(36).slice(-6).toUpperCase()}`,
      insights: buildLocalFallbackInsights(
        summary,
        'Gemini API not configured. Displaying reference-based educational summary.',
      ),
    };
  };

  const handleStartAnalysis = async () => {
    if (isProcessing) return;

    if (selectedFiles.length === 0) {
      setSelectionError('Please select at least one dataset to begin analysis.');
      return;
    }

    const capturedFiles = [...selectedFiles];
    const capturedIds = capturedFiles.map((f) => f.id);
    const token = ++runTokenRef.current;

    setSelectionError(null);
    setErrorMessage(null);
    setBackendReady(false);
    setAnalysisStatus('processing');

    window.setTimeout(() => {
      processingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);

    try {
      setStatusMessage('Computing aggregate dataset statistics');
      const baseSummary = buildGeneticSummary(capturedFiles);
      const filesMeta = capturedFiles.map((f) => ({
        id: f.id,
        name: f.name,
        type: f.type,
        size: f.size,
        recordCount: f.recordCount,
        validationStatus: f.validationStatus,
      }));

      // Run genuine Biopython + Pandas + NumPy FASTA quality engine whenever FASTA files are selected
      let fastaQuality: FastaQualityReport | null = null;
      const fastaPayloads = capturedFiles
        .filter((f) => f.type === 'fasta' && typeof f.rawText === 'string')
        .map((f) => ({
          name: f.name,
          content: f.rawText as string,
          size_bytes: f.size,
        }));

      let summary = baseSummary;
      if (fastaPayloads.length > 0) {
        setStatusMessage('Parsing FASTA records via Biopython, Pandas & NumPy');
        fastaQuality = await runBackendFastaQualityAnalysis(fastaPayloads);
        if (token !== runTokenRef.current) return;

        // If selection is FASTA-only, drive summary counts directly from genuine backend engine
        if (fastaPayloads.length === capturedFiles.length) {
          const agg = fastaQuality.aggregate;
          summary = {
            ...baseSummary,
            totalRecords: agg.totalRecords,
            validRecords: agg.validRecords,
            missingRecords: agg.missingIdRecords,
            invalidRecords: agg.invalidRecords,
            duplicateRecords: agg.duplicateIdRecords,
            completenessPercent: agg.completenessPct,
          };
        }
      }

      setStatusMessage('Running automated software validation checks');
      const updated = await Promise.all(
        testCases.map((tc) => (tc.kind === 'automated' ? executeSoftwareTestCase(tc) : Promise.resolve(tc))),
      );
      if (token !== runTokenRef.current) return;
      setTestCases(updated);
      setValidationMetrics(computeMetricsFromTests(updated));

      setStatusMessage(
        aiStatus.configured
          ? 'Requesting Gemini educational explanation'
          : 'Preparing educational concepts & reference summary',
      );
      const { analysisId, insights } = await fetchSanitizedInsights(summary, filesMeta);
      if (token !== runTokenRef.current) return;

      const completedRun: GeneticAnalysisRun = {
        analysisId,
        generatedAt: new Date().toISOString(),
        selectedFileIds: capturedIds,
        selectedFilesMeta: filesMeta,
        summary,
        insights,
        fastaQuality,
      };
      finalizeAnalysis(completedRun, token);
    } catch (e) {
      if (token !== runTokenRef.current) return;
      setBackendReady(false);
      setErrorMessage(
        e instanceof Error
          ? e.message
          : 'An unexpected error occurred during backend dataset analysis.',
      );
      setAnalysisStatus('error');
    }
  };

  const handleCancel = () => {
    runTokenRef.current += 1;
    setBackendReady(false);
    resetWorkflowToIdle();
    setStatusMessage('Analysis cancelled');
  };

  const handleChangeDataset = () => {
    runTokenRef.current += 1;
    setBackendReady(false);
    setSelectionError(null);
    resetWorkflowToIdle();
  };

  const runTestIds = async (ids: string[]) => {
    if (isRunningTests) return;
    setIsRunningTests(true);
    const working = [...testCases];
    for (let i = 0; i < working.length; i++) {
      if (!ids.includes(working[i].id)) continue;
      updateTestCase(working[i].id, { status: 'running' });
      const res = await executeSoftwareTestCase(working[i]);
      working[i] = res;
      updateTestCase(working[i].id, res);
    }
    setValidationMetrics(computeMetricsFromTests(working));
    setIsRunningTests(false);
  };

  const geneticMd = useMemo(
    () => (isCompleted && currentRun ? buildGeneticReportMarkdown(currentRun) : ''),
    [isCompleted, currentRun],
  );
  const evalMd = useMemo(
    () =>
      isCompleted && currentRun
        ? buildEvalReportMarkdown(currentRun.analysisId, validationMetrics, testCases)
        : '',
    [isCompleted, currentRun, validationMetrics, testCases],
  );

  const downloadMdFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* ROW 1: PAGE HEADER & COMPACT DATASET CONTEXT */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#0B716D]">
              <span>PAGE 04 · GENETIC ANALYSIS</span>
              <span className="px-2 py-0.5 rounded bg-[#DDF4EE] text-[#075451] text-[10px] normal-case font-semibold">
                Nipah Virus (NiV)
              </span>
            </div>
            <h2 className="font-heading font-bold text-2xl text-[#172B34] mt-1">
              Genetic Analysis
            </h2>
            <p className="text-xs text-[#71818B] mt-1 max-w-2xl">
              Explore genetic variation, molecular conservation and the scientific principles
              behind vaccine research.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[11px] ${
                aiStatus.configured
                  ? 'bg-[#EEF3FB] border-[#C9DAF4] text-[#2F5597]'
                  : 'bg-white border-[#E1E7EA] text-[#71818B]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  aiStatus.configured ? 'bg-[#4776C7]' : 'bg-[#D89A38]'
                }`}
              />
              {aiStatus.configured ? `Gemini (${aiStatus.model})` : 'Reference Fallback'}
            </span>
            {isCompleted && (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D]/50 text-[#172B34] font-medium"
              >
                <History className="w-3.5 h-3.5 text-[#0B716D]" />
                History ({history.length})
              </button>
            )}
            {isCompleted && (
              <button
                type="button"
                onClick={() => downloadMdFile('GENETIC_ANALYSIS_REPORT.md', geneticMd)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Export .md
              </button>
            )}
          </div>
        </div>

        {/* DATASET SELECTION PANEL (shown in idle & processing states) */}
        {(analysisStatus === 'idle' || isProcessing) && (
          <div className="rounded-lg bg-white border border-[#E1E7EA] p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#0B716D]">
                  Dataset Selection
                </div>
                <p className="text-[11px] text-[#71818B] mt-0.5">
                  Select one or more previously uploaded demonstration datasets to begin analysis.
                </p>
              </div>
              {eligibleFiles.length > 0 && (
                <div className="font-mono text-[11px] text-[#4B5D67] tabular-nums">
                  {selectedFiles.length} of {eligibleFiles.length} selected ·{' '}
                  <span className="font-semibold text-[#172B34]">{selectedRecordCount} records</span>
                  {selectedFiles.length > 0 ? ` · ${selectedSpan.label}` : ''}
                </div>
              )}
            </div>

            {eligibleFiles.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-[#CBD5DA] bg-[#F8FAFB] p-4 text-[#71818B]">
                <div className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-[#0B716D] shrink-0" />
                  <span>No eligible demonstration datasets uploaded yet.</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/upload')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] text-[#0B716D] font-semibold"
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Go to Upload Data
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {eligibleFiles.map((f) => {
                  const checked = selectedFileIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border transition-colors ${
                        isProcessing ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        checked
                          ? 'bg-[#F4FBF8] border-[#0B716D] text-[#075451]'
                          : 'bg-[#F8FAFB] border-[#E1E7EA] text-[#4B5D67] hover:border-[#9CC3BE]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isProcessing}
                        onChange={() => {
                          setSelectionError(null);
                          toggleFileId(f.id);
                        }}
                        className="accent-[#0B716D] w-3.5 h-3.5 mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-mono text-[11px] font-semibold truncate text-[#172B34]">
                          {f.name}
                        </div>
                        <div className="font-mono text-[10px] text-[#71818B] tabular-nums">
                          {formatFileSize(f.size)} · {f.recordCount} records · {f.type.toUpperCase()}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F4F6]">
              <div className="min-h-[18px]">
                {selectionError && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#C95252] font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {selectionError}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Dna className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                {isProcessing ? 'Analyzing...' : 'Start Genetic Analysis'}
              </button>
            </div>
          </div>
        )}

        {/* COMPACT COMPLETED STATUS BAR + POST-ANALYSIS ACTIONS */}
        {isCompleted && currentRun && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: REVEAL_EASE }}
            className="rounded-lg bg-white border border-[#BFE3DC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, ease: REVEAL_EASE }}
                className="w-8 h-8 rounded-full bg-[#DDF4EE] border border-[#96D7C9] flex items-center justify-center shrink-0"
              >
                <Check className="w-4 h-4 text-[#0B716D]" />
              </motion.div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading font-bold text-[#172B34]">Analysis Complete</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F5F7F8] border border-[#E1E7EA] text-[#0B716D]">
                    {currentRun.analysisId}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#71818B] truncate mt-0.5">
                  {currentRun.summary.selectedFileCount} dataset
                  {currentRun.summary.selectedFileCount === 1 ? '' : 's'} ·{' '}
                  {currentRun.summary.totalRecords} records · {currentRun.insights.source_label}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] text-[#172B34] font-medium transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#0B716D]" />
                Run Analysis Again
              </button>
              <button
                type="button"
                onClick={handleChangeDataset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] text-[#172B34] font-medium transition-colors"
              >
                <FolderSync className="w-3.5 h-3.5 text-[#0B716D]" />
                Change Dataset
              </button>
              <button
                type="button"
                onClick={() => downloadMdFile('GENETIC_ANALYSIS_REPORT.md', geneticMd)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
              </button>
            </div>
          </motion.div>
        )}

        {/* Compact Internal Section Jump Navigation (only after completion) */}
        {isCompleted && (
          <nav
            aria-label="Genetic analysis sections"
            className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-mono"
          >
            {SECTION_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => jumpTo(link.id)}
                className="shrink-0 px-2.5 py-1 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D] hover:text-[#0B716D] text-[#71818B] transition-colors"
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
      </div>

      {/* PROCESSING STATE: CINEMATIC 3D RNA MOLECULAR PROCESSING PANEL */}
      {isProcessing && (
        <div ref={processingRef} className="scroll-mt-20">
          <DNAProcessingPanel
            isProcessing
            isComplete={false}
            canSkip={false}
            statusMessage={statusMessage}
            onSkip={() => undefined}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* ERROR STATE */}
      {isError && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: REVEAL_EASE }}
          className="rounded-xl bg-white border border-[#E9C4C4] p-6 space-y-4 text-sm"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#C95252] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-heading font-bold text-[#172B34]">
                Analysis Could Not Be Completed
              </h3>
              <p className="text-xs text-[#5B6B73]">
                {errorMessage || 'An unexpected error prevented the analysis from finishing.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F3E2E2]">
            <button
              type="button"
              onClick={handleStartAnalysis}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Analysis
            </button>
            <button
              type="button"
              onClick={handleChangeDataset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] text-[#172B34] text-xs font-medium"
            >
              <FolderSync className="w-3.5 h-3.5 text-[#0B716D]" />
              Change Dataset
            </button>
          </div>
        </motion.div>
      )}

      {/* COMPLETED STATE: ALL EXISTING ANALYSIS & EDUCATIONAL SECTIONS */}
      {isCompleted && currentRun && (
        <div ref={resultsStartRef} className="space-y-6 scroll-mt-20">
          {/* 00. REAL BACKEND FASTA DATASET QUALITY ANALYSIS (when FASTA files were analyzed) */}
          {currentRun.fastaQuality && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: REVEAL_EASE }}
            >
              <FastaQualityPanel report={currentRun.fastaQuality} />
            </motion.div>
          )}

          {/* 01. FOUR SCIENTIFIC EDUCATIONAL CARDS */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: REVEAL_EASE }}
          >
            <ScientificOverviewCards onExplore={jumpTo} />
          </motion.div>

          {/* 02. INTERACTIVE GENETIC VARIATION EXPLORER */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.4, delay: 0.06, ease: REVEAL_EASE }}
          >
            <GeneticVariationExplorer />
          </motion.div>

          {/* 03. BEFORE & AFTER 3D MOLECULAR COMPARISON */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
          >
            <MolecularComparison />
          </motion.div>

          {/* 04. INTERACTIVE CONSERVATION & VARIATION HEATMAP */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
          >
            <ConservationHeatmap />
          </motion.div>

          {/* 05 & 06. CONSERVED VULNERABILITIES & VACCINE RESEARCH */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
          >
            <ConservedVaccineEducation />
          </motion.div>

          {/* 07 & 08. AI SCIENTIFIC INSIGHTS (LEFT) + CLINICAL ORGAN OVERVIEW (RIGHT) */}
          <motion.div
            id="ga-ai"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch scroll-mt-20"
          >
            <div className="lg:col-span-7 min-w-0">
              <AIScientificInsights
                geminiConfigured={aiStatus.configured}
                onDownloadMarkdown={() => downloadMdFile('GENETIC_ANALYSIS_REPORT.md', geneticMd)}
              />
            </div>
            <div className="lg:col-span-5 min-w-0">
              <MiniAnatomyViewer />
            </div>
          </motion.div>

          {/* 09. SCIENTIFIC EVIDENCE & VALIDATION STATUS */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
          >
            <EvidenceStatusPanel />
          </motion.div>

          {/* 10 & 11. SOFTWARE VALIDATION VS SCIENTIFIC EVALUATION (STRICTLY SEPARATED) */}
          <motion.div
            id="ga-testing"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
            className="space-y-5 scroll-mt-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 min-w-0">
                <ValidationPerformanceSection metrics={validationMetrics} testCases={testCases} />
              </div>
              <div className="lg:col-span-4 rounded-xl bg-white border border-[#E1E7EA] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#71818B]">
                    <AlertCircle className="w-3.5 h-3.5 text-[#D89A38]" />
                    Panel 2 · Scientific Evaluation
                  </div>
                  <h3 className="font-heading font-bold text-base text-[#172B34] mt-1">
                    Biological Prediction Status
                  </h3>
                  <p className="text-[11px] text-[#71818B] mt-0.5">
                    Software validation accuracy is strictly separate from biological prediction metrics.
                  </p>
                </div>
                <div className="divide-y divide-[#EEF2F3] text-xs">
                  {[
                    ['Mutation-specific prediction accuracy', 'Not evaluated'],
                    ['Vaccine target identification accuracy', 'Not evaluated'],
                    ['Clinical prediction accuracy', 'Not evaluated'],
                    ['Experimental evidence', 'Not available'],
                  ].map(([k, v]) => (
                    <div key={k} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-[#4B5D67]">{k}</span>
                      <span className="px-2 py-0.5 rounded bg-[#F5F7F8] border border-[#E1E7EA] text-[#5B6B73] font-mono text-[10px] shrink-0">
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="text-[10.5px] text-[#71818B] flex items-center gap-1.5 pt-1 border-t border-[#F0F4F6]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0B716D] shrink-0" />
                  <span>Zero pathogen prediction checkpoints loaded.</span>
                </div>
              </div>
            </div>

            <SoftwareTestCases
              testCases={testCases}
              isRunning={isRunningTests}
              onRunAll={() => runTestIds(testCases.map((t) => t.id))}
              onRunSelected={runTestIds}
              onRetestFailed={() =>
                runTestIds(testCases.filter((t) => t.status === 'failed').map((t) => t.id))
              }
              onDownloadReport={() => downloadMdFile('EVAL_REPORT.md', evalMd)}
            />
          </motion.div>

          {/* 12. MARKDOWN REPORT EXPORTS */}
          <motion.div
            id="ga-reports"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.42, ease: REVEAL_EASE }}
            className="scroll-mt-20"
          >
            <MarkdownReportPreview geneticMd={geneticMd} evalMd={evalMd} hasRun />
          </motion.div>
        </div>
      )}

      {/* EXPERIMENTAL PROTEIN STRUCTURE EXPLORER (Independent of Synthetic Workflow) */}
      <ProteinStructureExplorer />

      {/* History Drawer */}
      {historyOpen && (
        <div className="fixed inset-y-0 right-0 z-50 w-[min(92vw,360px)] bg-white border-l border-[#E1E7EA] shadow-2xl flex flex-col">
          <div className="px-5 py-4 border-b border-[#E1E7EA] flex items-center justify-between bg-[#F5F7F8]">
            <h3 className="font-heading font-bold text-sm text-[#172B34]">Analysis History</h3>
            <button onClick={() => setHistoryOpen(false)} className="p-1 text-[#71818B] hover:text-[#172B34]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
            {history.length === 0 ? (
              <p className="text-xs text-[#71818B] text-center py-8">No completed runs yet.</p>
            ) : (
              history.map((h) => (
                <button
                  key={h.analysisId}
                  type="button"
                  onClick={() => {
                    setCurrentRun(h);
                    setErrorMessage(null);
                    setAnalysisStatus('completed');
                    setHistoryOpen(false);
                  }}
                  className="w-full text-left p-3 rounded-lg border border-[#E1E7EA] hover:border-[#0B716D] bg-[#FAFBFB] text-xs space-y-1"
                >
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#0B716D] font-semibold">{h.analysisId}</span>
                    <span className="text-[#71818B]">{h.summary.totalRecords} rec</span>
                  </div>
                  <div className="text-[11px] text-[#4B5D67] truncate">{h.insights.source_label}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
