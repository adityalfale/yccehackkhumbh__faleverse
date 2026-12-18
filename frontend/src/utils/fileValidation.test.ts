import { describe, expect, it } from 'vitest';
import { validateAndParseFile } from './fileValidation';
import {
  computeLengthStats,
  computeQualityBreakdown,
  formatDateSpan,
  formatRecordDate,
  generateDeterministicInsights,
} from '../components/analysis/analysisUtils';

describe('Historical date extraction & analytics calculations', () => {
  it('extracts exact 2023–2025 monthly dates from synthetic 36-record FASTA', async () => {
    const entries: string[] = [];
    for (const year of [2023, 2024, 2025]) {
      for (let m = 1; m <= 12; m++) {
        const mm = String(m).padStart(2, '0');
        entries.push(
          `>SYNTH_${year}_${mm} | date=${year}-${mm}-15 | region=REF-A\n${'ACGT'.repeat(30)}`,
        );
      }
    }
    const file = new File([entries.join('\n')], 'synthetic_36.fasta', { type: 'text/plain' });
    const parsed = await validateAndParseFile(file, new Set());

    expect(parsed.validationStatus).toBe('valid');
    expect(parsed.recordCount).toBe(36);

    const byYear: Record<number, number> = {};
    for (const r of parsed.records) {
      expect(r.collection_year).not.toBe(2026);
      if (r.collection_year) {
        byYear[r.collection_year] = (byYear[r.collection_year] ?? 0) + 1;
      }
    }
    expect(byYear).toEqual({ 2023: 12, 2024: 12, 2025: 12 });

    const span = formatDateSpan(parsed.records);
    expect(span.label).toBe('Jan 2023 – Dec 2025');
    expect(span.yearCount).toBe(3);

    const quality = computeQualityBreakdown(parsed.records);
    expect(quality).toEqual({
      total: 36,
      valid: 36,
      missing: 0,
      invalid: 0,
      duplicate: 0,
      completenessPercent: 100,
    });

    const stats = computeLengthStats(parsed.records);
    expect(stats?.min).toBe(120);
    expect(stats?.max).toBe(120);
    expect(stats?.mean).toBe(120);
    expect(stats?.median).toBe(120);

    const insights = generateDeterministicInsights(parsed.records, quality);
    expect(insights.some((i) => i.text.includes('36 records passed schema validation'))).toBe(true);
    expect(insights.some((i) => i.text.includes('All 36 months'))).toBe(true);
  });

  it('returns Unknown instead of current year (2026) when FASTA header lacks dates', async () => {
    const file = new File(['>SYNTH_NODATE | fictional sequence\nACGTACGT'], 'nodate.fasta', {
      type: 'text/plain',
    });
    const parsed = await validateAndParseFile(file, new Set());
    expect(parsed.records[0].collection_year).toBeNull();
    expect(parsed.records[0].collection_month).toBeNull();
    expect(formatRecordDate(parsed.records[0])).toBe('Unknown');
  });

  it('accepts valid flexible JSON schemas without falsely marking them FLAGGED', async () => {
    const payload = {
      samples: [
        { id: 'S-1', date: '2024-03-10', region: 'Zone-A', sequence: 'ACGTACGTACGT' },
        { id: 'S-2', date: '2024-04-12', length: 24 },
      ],
    };
    const file = new File([JSON.stringify(payload)], 'flexible.json', {
      type: 'application/json',
    });
    const parsed = await validateAndParseFile(file, new Set());
    expect(parsed.validationStatus).toBe('valid');
    expect(parsed.validRecordCount).toBe(2);
    expect(parsed.missingCount).toBe(0);
    expect(parsed.records[0].collection_year).toBe(2024);
    expect(parsed.records[0].collection_month).toBe(3);
    expect(parsed.records[0].region_code).toBe('Zone-A');
    expect(parsed.records[0].length_nt).toBe(12);
    expect(parsed.records[1].length_nt).toBe(24);
  });

  it('still flags explicit null collection_year and duplicate IDs in JSON', async () => {
    const payload = [
      { record_id: 'D-1', collection_year: 2023, region_code: 'R1' },
      { record_id: 'D-1', collection_year: 2023, region_code: 'R1' },
      { record_id: 'D-2', collection_year: null, region_code: 'R2' },
    ];
    const file = new File([JSON.stringify(payload)], 'issues.json', {
      type: 'application/json',
    });
    const parsed = await validateAndParseFile(file, new Set());
    expect(parsed.validationStatus).toBe('warning');
    expect(parsed.duplicateCount).toBe(1);
    expect(parsed.missingCount).toBe(1);
  });
});
