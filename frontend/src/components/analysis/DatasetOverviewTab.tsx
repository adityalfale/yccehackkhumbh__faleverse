import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Database,
  UploadCloud,
  Download,
  RefreshCw,
  SlidersHorizontal,
  X,
  AlertCircle,
} from 'lucide-react';
import { DemoRecord, UploadedFileItem } from '../../types';
import {
  FastaQualityReport,
  runBackendFastaQualityAnalysis,
} from '../../services/fastaQualityApi';
import { FastaQualityPanel } from './FastaQualityPanel';
import {
  AnalysisFilterState,
  DatasetInsightItem,
  INITIAL_ANALYSIS_FILTERS,
  MONTH_SHORT,
  applyRecordFilters,
  computeQualityBreakdown,
  exportRecordsAsCSV,
  formatDateSpan,
  generateDeterministicInsights,
} from './analysisUtils';
import { DatasetSummaryCards } from './DatasetSummaryCards';
import { RecordsTimeline } from './RecordsTimeline';
import { DataQualityGauge } from './DataQualityGauge';
import { TemporalCoverageHeatmap } from './TemporalCoverageHeatmap';
import { RecordLengthDistribution } from './RecordLengthDistribution';
import { SourceDistribution } from './SourceDistribution';
import { DatasetInsights } from './DatasetInsights';
import { RecordExplorer } from './RecordExplorer';

interface DatasetOverviewTabProps {
  files: UploadedFileItem[];
  allRecords: DemoRecord[];
  onLoadSample: () => void;
}

export const DatasetOverviewTab: React.FC<DatasetOverviewTabProps> = ({
  files,
  allRecords,
  onLoadSample,
}) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<AnalysisFilterState>(INITIAL_ANALYSIS_FILTERS);
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [fastaReport, setFastaReport] = useState<FastaQualityReport | null>(null);
  const [fastaError, setFastaError] = useState<string | null>(null);

  const fastaFilesWithText = useMemo(
    () =>
      files
        .filter((f) => f.type === 'fasta' && typeof f.rawText === 'string')
        .map((f) => ({ name: f.name, content: f.rawText as string, size_bytes: f.size })),
    [files],
  );

  useEffect(() => {
    let active = true;
    if (fastaFilesWithText.length === 0) {
      setFastaReport(null);
      setFastaError(null);
      return undefined;
    }
    setFastaError(null);
    runBackendFastaQualityAnalysis(fastaFilesWithText)
      .then((res) => {
        if (active) setFastaReport(res);
      })
      .catch((err) => {
        if (active) {
          setFastaReport(null);
          setFastaError(
            err instanceof Error
              ? err.message
              : 'Backend FASTA quality engine is unreachable.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [fastaFilesWithText, refreshTick]);

  const patchFilters = (patch: Partial<AnalysisFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const resetFilters = () => setFilters(INITIAL_ANALYSIS_FILTERS);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRecords) {
      set.add(r.collection_year !== null ? String(r.collection_year) : 'unknown');
    }
    return Array.from(set).sort((a, b) => {
      if (a === 'unknown') return 1;
      if (b === 'unknown') return -1;
      return Number(a) - Number(b);
    });
  }, [allRecords]);

  const availableFiles = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.source_file))).sort(),
    [allRecords],
  );

  const filteredRecords = useMemo(
    () => applyRecordFilters(allRecords, filters),
    [allRecords, filters, refreshTick], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const quality = useMemo(() => computeQualityBreakdown(filteredRecords), [filteredRecords]);
  const span = useMemo(() => formatDateSpan(filteredRecords), [filteredRecords]);
  const sourceFileCount = useMemo(
    () => new Set(filteredRecords.map((r) => r.source_file)).size,
    [filteredRecords],
  );
  const insights = useMemo(
    () => generateDeterministicInsights(filteredRecords, quality),
    [filteredRecords, quality],
  );

  const hasActiveFilters =
    filters.year !== 'all' ||
    filters.month !== null ||
    filters.status !== 'all' ||
    filters.sourceFile !== 'all' ||
    Boolean(filters.search.trim()) ||
    Boolean(filters.customStart) ||
    Boolean(filters.customEnd);

  const focusSection = (target: DatasetInsightItem['focusTarget']) => {
    const el = document.getElementById(`section-${target}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Empty State (zero fake values or prefilled charts)
  if (files.length === 0 || allRecords.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E1E7EA] p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#DDF4EE] text-[#0B716D] flex items-center justify-center mx-auto">
          <Database className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-heading font-bold text-lg text-[#172B34]">No dataset loaded</h3>
          <p className="text-sm text-[#71818B] max-w-md mx-auto">
            Upload a demonstration dataset to explore its statistics and visualizations.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate('/upload')}
            className="px-4 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Upload Data
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="px-4 py-2 rounded-md border border-[#E1E7EA] bg-[#F5F7F8] hover:border-[#0B716D]/50 text-[#172B34] text-xs font-semibold transition-colors"
          >
            Load Sample Dataset
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-5"
    >
      {/* Dataset Context Bar & Compact Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white border border-[#E1E7EA]">
        <div className="text-xs text-[#71818B] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
          <span className="font-mono font-semibold text-[#172B34]">
            {filteredRecords.length} record{filteredRecords.length === 1 ? '' : 's'}
          </span>
          <span aria-hidden="true">•</span>
          <span className="font-mono">
            {sourceFileCount} source file{sourceFileCount === 1 ? '' : 's'}
          </span>
          <span aria-hidden="true">•</span>
          <span className="font-mono text-[#075451]">{span.label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.year}
            onChange={(e) => patchFilters({ year: e.target.value })}
            aria-label="Date range selector"
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-[#F5F7F8] text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          >
            <option value="all">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y === 'unknown' ? 'Unknown' : y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowFiltersBar((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
              showFiltersBar || hasActiveFilters
                ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]'
                : 'border-[#E1E7EA] bg-white text-[#172B34] hover:border-[#0B716D]/50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter
          </button>

          <button
            type="button"
            onClick={() => exportRecordsAsCSV(filteredRecords)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-white hover:border-[#0B716D]/50 text-xs font-medium text-[#172B34] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#0B716D]" />
            Export
          </button>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            title="Recompute metrics"
            aria-label="Refresh metrics"
            className="p-1.5 rounded-md border border-[#E1E7EA] bg-white hover:border-[#0B716D]/50 text-[#71818B] hover:text-[#0B716D] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Filter Drawer & Active Chips */}
      {(showFiltersBar || hasActiveFilters) && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5F7F8] border border-[#E1E7EA] text-xs">
          {showFiltersBar && (
            <>
              <select
                value={filters.status}
                onChange={(e) => patchFilters({ status: e.target.value })}
                className="px-2.5 py-1 rounded border border-[#E1E7EA] bg-white text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="valid">Valid</option>
                <option value="missing_field">Missing</option>
                <option value="invalid_format">Invalid</option>
                <option value="duplicate">Duplicate</option>
              </select>
              <select
                value={filters.sourceFile}
                onChange={(e) => patchFilters({ sourceFile: e.target.value })}
                className="px-2.5 py-1 rounded border border-[#E1E7EA] bg-white text-xs"
              >
                <option value="all">All Sources</option>
                {availableFiles.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </>
          )}

          {filters.year !== 'all' && (
            <FilterChip
              label={`Year: ${filters.year}`}
              onRemove={() => patchFilters({ year: 'all' })}
            />
          )}
          {filters.month !== null && (
            <FilterChip
              label={`Month: ${MONTH_SHORT[filters.month - 1]}`}
              onRemove={() => patchFilters({ month: null })}
            />
          )}
          {filters.status !== 'all' && (
            <FilterChip
              label={`Status: ${filters.status}`}
              onRemove={() => patchFilters({ status: 'all' })}
            />
          )}
          {filters.sourceFile !== 'all' && (
            <FilterChip
              label={`File: ${filters.sourceFile}`}
              onRemove={() => patchFilters({ sourceFile: 'all' })}
            />
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto text-[11px] font-mono font-semibold text-[#0B716D] hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* ROW 1: Four Summary Cards */}
      <DatasetSummaryCards
        records={filteredRecords}
        quality={quality}
        sourceFileCount={sourceFileCount}
      />

      {/* ROW 2: Records Over Time (65%) + Data Quality Gauge (35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 min-w-0">
          <RecordsTimeline
            records={filteredRecords}
            customStart={filters.customStart}
            customEnd={filters.customEnd}
            onCustomRangeChange={(customStart, customEnd) =>
              patchFilters({ customStart, customEnd })
            }
          />
        </div>
        <div className="lg:col-span-4 min-w-0">
          <DataQualityGauge quality={quality} />
        </div>
      </div>

      {/* ROW 3: Full-Width Temporal Data Coverage Heatmap */}
      <TemporalCoverageHeatmap
        records={applyRecordFilters(allRecords, { ...filters, month: null })}
        selectedYear={filters.year}
        selectedMonth={filters.month}
        onSelectYearMonth={(year, month) => patchFilters({ year, month })}
        onClearMonthFilter={() => patchFilters({ month: null })}
      />

      {/* ROW 4: Record Length Distribution (60%) + Source Distribution & Insights (40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <RecordLengthDistribution records={filteredRecords} />
        </div>
        <div className="lg:col-span-5 min-w-0 space-y-5">
          <SourceDistribution records={filteredRecords} files={files} />
          <DatasetInsights insights={insights} onFocusSection={focusSection} />
        </div>
      </div>

      {/* ROW 5: Real Backend FASTA Dataset Quality Analysis (when FASTA files uploaded) */}
      {fastaReport && (
        <FastaQualityPanel
          report={fastaReport}
          title="Uploaded FASTA Quality Analysis (Biopython · Pandas · NumPy)"
        />
      )}
      {fastaError && fastaFilesWithText.length > 0 && (
        <div className="rounded-lg border border-[#ECC2C2] bg-[#FBECEC] px-4 py-3 text-xs text-[#8E2A2A] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{fastaError} — Start the FastAPI backend to compute real FASTA statistics.</span>
        </div>
      )}

      {/* ROW 6: Full-Width Record Explorer Table */}
      <RecordExplorer
        allRecords={allRecords}
        filteredRecords={filteredRecords}
        filters={filters}
        availableYears={availableYears}
        availableFiles={availableFiles}
        onFilterChange={patchFilters}
        onResetFilters={resetFilters}
        hasActiveFilters={hasActiveFilters}
      />
    </motion.div>
  );
};

const FilterChip: React.FC<{ label: string; onRemove: () => void }> = ({ label, onRemove }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#0B716D]/30 text-[#075451] font-mono text-[11px]">
    {label}
    <button type="button" onClick={onRemove} aria-label={`Remove filter ${label}`}>
      <X className="w-3 h-3" />
    </button>
  </span>
);
