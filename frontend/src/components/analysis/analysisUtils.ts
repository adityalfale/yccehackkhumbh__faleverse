import { DemoRecord, UploadedFileItem } from '../../types';

export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export interface AnalysisFilterState {
  year: string; // 'all' or '2023'
  month: number | null; // 1..12 or null
  status: string; // 'all' | 'valid' | 'missing_field' | 'invalid_format' | 'duplicate'
  sourceFile: string; // 'all' or filename
  search: string;
  customStart: string; // 'YYYY-MM' or ''
  customEnd: string; // 'YYYY-MM' or ''
}

export const INITIAL_ANALYSIS_FILTERS: AnalysisFilterState = {
  year: 'all',
  month: null,
  status: 'all',
  sourceFile: 'all',
  search: '',
  customStart: '',
  customEnd: '',
};

export function getRecordYearMonthKey(r: DemoRecord): string | null {
  if (!r.collection_year) return null;
  if (r.collection_month && r.collection_month >= 1 && r.collection_month <= 12) {
    return `${r.collection_year}-${String(r.collection_month).padStart(2, '0')}`;
  }
  return null;
}

export function formatRecordDate(r: DemoRecord): string {
  if (!r.collection_year) return 'Unknown';
  if (r.collection_month && r.collection_month >= 1 && r.collection_month <= 12) {
    return `${MONTH_SHORT[r.collection_month - 1]} ${r.collection_year}`;
  }
  return String(r.collection_year);
}

export function formatDateSpan(records: DemoRecord[]): {
  label: string;
  startLabel: string;
  endLabel: string;
  yearCount: number;
  years: number[];
} {
  const dated = records.filter((r) => r.collection_year !== null) as (DemoRecord & {
    collection_year: number;
  })[];
  if (dated.length === 0) {
    return {
      label: 'Date metadata unavailable',
      startLabel: 'Unknown',
      endLabel: 'Unknown',
      yearCount: 0,
      years: [],
    };
  }

  const years = Array.from(new Set(dated.map((r) => r.collection_year))).sort((a, b) => a - b);
  const ymKeys = dated
    .map((r) => getRecordYearMonthKey(r))
    .filter((k): k is string => Boolean(k))
    .sort();

  if (ymKeys.length > 0) {
    const [sy, sm] = ymKeys[0].split('-').map(Number);
    const [ey, em] = ymKeys[ymKeys.length - 1].split('-').map(Number);
    const startLabel = `${MONTH_SHORT[sm - 1]} ${sy}`;
    const endLabel = `${MONTH_SHORT[em - 1]} ${ey}`;
    return {
      label: startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`,
      startLabel,
      endLabel,
      yearCount: years.length,
      years,
    };
  }

  const startLabel = String(years[0]);
  const endLabel = String(years[years.length - 1]);
  return {
    label: startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`,
    startLabel,
    endLabel,
    yearCount: years.length,
    years,
  };
}

export function applyRecordFilters(
  records: DemoRecord[],
  filters: AnalysisFilterState,
): DemoRecord[] {
  const q = filters.search.trim().toLowerCase();
  return records.filter((r) => {
    if (filters.year !== 'all' && String(r.collection_year ?? 'unknown') !== filters.year) {
      return false;
    }
    if (filters.month !== null && r.collection_month !== filters.month) {
      return false;
    }
    if (filters.status !== 'all' && r.quality_flag !== filters.status) {
      return false;
    }
    if (filters.sourceFile !== 'all' && r.source_file !== filters.sourceFile) {
      return false;
    }
    if (filters.customStart || filters.customEnd) {
      const ym = getRecordYearMonthKey(r);
      if (!ym) return false;
      if (filters.customStart && ym < filters.customStart) return false;
      if (filters.customEnd && ym > filters.customEnd) return false;
    }
    if (q) {
      const hay = `${r.record_id} ${r.sample_group} ${r.region_code} ${r.quality_flag} ${r.source_file} ${formatRecordDate(r)} ${r.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function inferFileType(r: DemoRecord, files: UploadedFileItem[]): string {
  if (r.file_type) return r.file_type.toUpperCase();
  const matched = files.find((f) => f.name === r.source_file);
  if (matched) return matched.type.toUpperCase();
  const ext = r.source_file.split('.').pop()?.toLowerCase();
  if (ext === 'fa' || ext === 'fna' || ext === 'fasta') return 'FASTA';
  if (ext === 'csv') return 'CSV';
  if (ext === 'json') return 'JSON';
  return 'OTHER';
}

export interface LengthStats {
  count: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  bins: { range: string; start: number; end: number; count: number }[];
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeLengthStats(records: DemoRecord[]): LengthStats | null {
  const vals = records
    .map((r) => r.length_nt)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
    .sort((a, b) => a - b);

  if (vals.length === 0) return null;

  const min = vals[0];
  const max = vals[vals.length - 1];
  const mean = vals.reduce((acc, v) => acc + v, 0) / vals.length;
  const median = quantile(vals, 0.5);
  const q1 = quantile(vals, 0.25);
  const q3 = quantile(vals, 0.75);

  if (min === max) {
    return {
      count: vals.length,
      min,
      max,
      mean: Math.round(mean * 10) / 10,
      median: Math.round(median * 10) / 10,
      q1: Math.round(q1 * 10) / 10,
      q3: Math.round(q3 * 10) / 10,
      bins: [{ range: `${min}`, start: min, end: max, count: vals.length }],
    };
  }

  const binCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(vals.length))));
  const width = Math.max(1, Math.ceil((max - min + 1) / binCount));
  const bins: LengthStats['bins'] = [];

  for (let i = 0; i < binCount; i++) {
    const start = min + i * width;
    const end = i === binCount - 1 ? Math.max(max, start + width - 1) : start + width - 1;
    const count = vals.filter((v) => v >= start && (i === binCount - 1 ? v <= end : v <= end)).length;
    if (count > 0 || start <= max) {
      bins.push({ range: `${start}–${end}`, start, end, count });
    }
  }

  return {
    count: vals.length,
    min,
    max,
    mean: Math.round(mean * 10) / 10,
    median: Math.round(median * 10) / 10,
    q1: Math.round(q1 * 10) / 10,
    q3: Math.round(q3 * 10) / 10,
    bins,
  };
}

export interface QualityBreakdown {
  total: number;
  valid: number;
  missing: number;
  invalid: number;
  duplicate: number;
  completenessPercent: number;
}

export function computeQualityBreakdown(records: DemoRecord[]): QualityBreakdown {
  const total = records.length;
  let valid = 0;
  let missing = 0;
  let invalid = 0;
  let duplicate = 0;
  for (const r of records) {
    if (r.quality_flag === 'valid') valid++;
    else if (r.quality_flag === 'missing_field') missing++;
    else if (r.quality_flag === 'invalid_format') invalid++;
    else if (r.quality_flag === 'duplicate') duplicate++;
  }
  const completenessPercent = total > 0 ? Math.round((valid / total) * 1000) / 10 : 0;
  return { total, valid, missing, invalid, duplicate, completenessPercent };
}

export interface DatasetInsightItem {
  id: string;
  text: string;
  tone: 'teal' | 'blue' | 'amber' | 'red' | 'indigo';
  focusTarget: 'quality' | 'timeline' | 'heatmap' | 'lengths' | 'sources' | 'table';
}

export function generateDeterministicInsights(
  records: DemoRecord[],
  quality: QualityBreakdown,
): DatasetInsightItem[] {
  const out: DatasetInsightItem[] = [];
  if (records.length === 0) return out;

  const span = formatDateSpan(records);
  if (quality.valid === quality.total) {
    out.push({
      id: 'all-valid',
      text: `${quality.valid} record${quality.valid === 1 ? '' : 's'} passed schema validation.`,
      tone: 'teal',
      focusTarget: 'quality',
    });
  } else {
    out.push({
      id: 'partial-valid',
      text: `${quality.valid} of ${quality.total} records passed validation (${quality.completenessPercent}% completeness).`,
      tone: 'teal',
      focusTarget: 'quality',
    });
  }

  if (span.yearCount > 0) {
    out.push({
      id: 'year-span',
      text: `The dataset spans ${span.yearCount} calendar year${span.yearCount === 1 ? '' : 's'} (${span.startLabel === span.endLabel ? span.startLabel : `${span.years[0]}–${span.years[span.years.length - 1]}`}).`,
      tone: 'blue',
      focusTarget: 'timeline',
    });
  } else {
    out.push({
      id: 'no-dates',
      text: 'No historical date metadata was found in the displayed records.',
      tone: 'amber',
      focusTarget: 'table',
    });
  }

  // Monthly coverage count across represented years
  const ymSet = new Set(records.map((r) => getRecordYearMonthKey(r)).filter(Boolean));
  if (span.yearCount > 0 && ymSet.size > 0) {
    const possible = span.yearCount * 12;
    if (ymSet.size === possible) {
      out.push({
        id: 'full-months',
        text: `All ${possible} months across ${span.years[0]}–${span.years[span.years.length - 1]} contain at least one record.`,
        tone: 'teal',
        focusTarget: 'heatmap',
      });
    } else {
      out.push({
        id: 'partial-months',
        text: `${ymSet.size} of ${possible} months contain at least one record with monthly metadata.`,
        tone: 'blue',
        focusTarget: 'heatmap',
      });
    }
  }

  if (quality.duplicate === 0) {
    out.push({
      id: 'no-dups',
      text: 'No duplicate record identifiers were detected.',
      tone: 'indigo',
      focusTarget: 'quality',
    });
  } else {
    out.push({
      id: 'has-dups',
      text: `${quality.duplicate} duplicate record identifier${quality.duplicate === 1 ? '' : 's'} flagged for review.`,
      tone: 'indigo',
      focusTarget: 'table',
    });
  }

  if (quality.missing === 0 && quality.invalid === 0 && quality.duplicate === 0) {
    out.push({
      id: 'complete-info',
      text: 'All displayed records contain complete, valid fields.',
      tone: 'teal',
      focusTarget: 'quality',
    });
  } else if (quality.invalid > 0) {
    out.push({
      id: 'has-invalid',
      text: `${quality.invalid} record${quality.invalid === 1 ? '' : 's'} failed format validation.`,
      tone: 'red',
      focusTarget: 'table',
    });
  } else if (quality.missing > 0) {
    out.push({
      id: 'has-missing',
      text: `${quality.missing} record${quality.missing === 1 ? '' : 's'} are missing expected metadata fields.`,
      tone: 'amber',
      focusTarget: 'table',
    });
  }

  return out;
}

export function exportRecordsAsCSV(records: DemoRecord[], filename = 'bioscope_filtered_records.csv'): void {
  const cols = [
    'record_id',
    'sample_group',
    'collection_date',
    'collection_year',
    'collection_month',
    'region_code',
    'length_nt',
    'quality_flag',
    'source_file',
  ];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    cols.join(','),
    ...records.map((r) =>
      [
        r.record_id,
        r.sample_group,
        r.collection_date ?? '',
        r.collection_year ?? '',
        r.collection_month ?? '',
        r.region_code,
        r.length_nt ?? '',
        r.quality_flag,
        r.source_file,
      ]
        .map(esc)
        .join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
