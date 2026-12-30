export interface FastaLengthStats {
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
  std: number | null;
  totalCharacters: number;
  nonEmptyCount: number;
}

export interface FastaFileQualitySummary {
  filename: string;
  sizeBytes: number;
  status: 'valid' | 'warning' | 'invalid';
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateIdRecords: number;
  duplicateSequenceRecords: number;
  missingIdRecords: number;
  emptySequenceRecords: number;
  validPct: number;
  invalidPct: number;
  duplicateIdPct: number;
  missingIdPct: number;
  emptySequencePct: number;
  minLength: number | null;
  maxLength: number | null;
  meanLength: number | null;
  medianLength: number | null;
  stdLength: number | null;
  totalCharacters: number;
  warnings: string[];
}

export interface FastaQualityReport {
  analysisId: string;
  engine: string;
  scope: string;
  computedAt: string;
  durationMs: number;
  aggregate: {
    totalFiles: number;
    totalRecords: number;
    validRecords: number;
    invalidRecords: number;
    duplicateIdRecords: number;
    duplicateSequenceRecords: number;
    missingIdRecords: number;
    emptySequenceRecords: number;
    invalidCharRecords: number;
    validPct: number;
    invalidPct: number;
    duplicateIdPct: number;
    missingIdPct: number;
    emptySequencePct: number;
    completenessPct: number;
    lengthStats: FastaLengthStats;
  };
  files: FastaFileQualitySummary[];
  charts: {
    qualityBreakdown: { name: string; count: number; pct: number; color: string }[];
    lengthHistogram: { label: string; min: number; max: number; count: number }[];
    fileComparison: {
      filename: string;
      valid: number;
      invalid: number;
      duplicateId: number;
      validPct: number;
    }[];
  };
  disclaimer: string;
  reportMarkdown: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export async function runBackendFastaQualityAnalysis(
  files: { name: string; content: string; size_bytes: number }[],
): Promise<FastaQualityReport> {
  const resp = await fetch(`${API_BASE}/genetic-analysis/fasta-quality`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const err = await resp.json();
      if (err?.detail) detail = String(err.detail);
    } catch {
      // keep HTTP detail
    }
    throw new Error(`FASTA quality analysis failed: ${detail}`);
  }
  return (await resp.json()) as FastaQualityReport;
}
