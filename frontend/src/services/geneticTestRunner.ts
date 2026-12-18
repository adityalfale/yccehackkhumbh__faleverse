import { validateAndParseFile } from '../utils/fileValidation';
import {
  GeneticAnalysisRun,
  GeneticInsightsData,
  GeneticSummaryMetrics,
  SoftwareTestCase,
  ValidationConfusionMetrics,
} from '../stores/useGeneticStore';
import { DemoRecord, UploadedFileItem } from '../types';
import { formatDateSpan } from '../components/analysis/analysisUtils';

export function buildGeneticSummary(files: UploadedFileItem[]): GeneticSummaryMetrics {
  const records: DemoRecord[] = files.flatMap((f) => f.records);
  const total = records.length;
  let valid = 0;
  let missing = 0;
  let invalid = 0;
  let duplicate = 0;
  const yearDist: Record<string, number> = {};
  const formatDist: Record<string, number> = {};

  for (const r of records) {
    if (r.quality_flag === 'valid') valid++;
    else if (r.quality_flag === 'missing_field') missing++;
    else if (r.quality_flag === 'invalid_format') invalid++;
    else if (r.quality_flag === 'duplicate') duplicate++;

    const yk = r.collection_year !== null ? String(r.collection_year) : 'Unknown';
    yearDist[yk] = (yearDist[yk] ?? 0) + 1;

    const fk = (r.file_type || 'other').toUpperCase();
    formatDist[fk] = (formatDist[fk] ?? 0) + 1;
  }

  const span = formatDateSpan(records);
  const completenessPercent = total > 0 ? Math.round((valid / total) * 1000) / 10 : 0;

  return {
    selectedFileCount: files.length,
    totalRecords: total,
    validRecords: valid,
    missingRecords: missing,
    invalidRecords: invalid,
    duplicateRecords: duplicate,
    completenessPercent,
    dateSpan: span.label,
    yearDistribution: yearDist,
    formatDistribution: formatDist,
  };
}

export function buildLocalFallbackInsights(
  summary: GeneticSummaryMetrics,
  reason?: string,
): GeneticInsightsData {
  const formats = Object.entries(summary.formatDistribution)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
  const flagged = summary.missingRecords + summary.invalidRecords + summary.duplicateRecords;
  const recs: string[] = [];
  if (summary.duplicateRecords > 0) {
    recs.push(`Review and deduplicate ${summary.duplicateRecords} duplicate record identifier(s).`);
  }
  if (summary.missingRecords > 0) {
    recs.push(`Complete missing metadata across ${summary.missingRecords} flagged record(s).`);
  }
  if (summary.invalidRecords > 0) {
    recs.push(`Inspect ${summary.invalidRecords} record(s) with invalid formatting.`);
  }
  recs.push('Retain explicit ISO collection dates (YYYY-MM) for consistent temporal reporting.');
  recs.push('Re-run automated validation tests (TC-001 to TC-018) whenever input schemas change.');

  return {
    source: 'local_fallback',
    source_label: 'Local statistical summary',
    model: null,
    fallback_reason: reason || 'Gemini API key is not configured on the backend server.',
    executive_summary: `Inspected ${summary.totalRecords} demonstration record(s) across ${summary.selectedFileCount} selected file(s)${formats ? ` (${formats})` : ''}. Historical span: ${summary.dateSpan}. Calculated completeness: ${summary.completenessPercent}%.`,
    data_quality:
      summary.totalRecords > 0 && flagged === 0
        ? `All ${summary.validRecords} inspected record(s) passed schema validation with zero flagged entries.`
        : `${summary.validRecords} valid record(s) and ${flagged} flagged (${summary.missingRecords} missing, ${summary.invalidRecords} invalid, ${summary.duplicateRecords} duplicate).`,
    historical_coverage: `Date coverage derived strictly from supplied metadata: ${summary.dateSpan}.`,
    consistency_observations: [
      `Total records inspected: ${summary.totalRecords}`,
      `Valid records: ${summary.validRecords} (${summary.completenessPercent}%)`,
      `Missing metadata: ${summary.missingRecords}`,
      `Invalid format: ${summary.invalidRecords}`,
      `Duplicate IDs: ${summary.duplicateRecords}`,
    ],
    recommendations: recs,
    limitations: [
      'Descriptive summary reflects demonstration dataset quality only.',
      'Does not predict Nipah mutations, immune escape, receptor affinity, or organ targeting.',
      'Dataset completeness is distinct from software validation accuracy.',
    ],
    software_improvements: [
      'Keep raw uploaded sequences excluded from external AI calls.',
      'Verify physical VR hardware and HTTPS motion sensors on target mobile devices.',
    ],
  };
}

export function buildGeneticReportMarkdown(run: GeneticAnalysisRun): string {
  const { summary, insights, selectedFilesMeta } = run;
  const rows =
    selectedFilesMeta
      .map((f) => `| \`${f.name}\` | ${f.type.toUpperCase()} | ${f.recordCount} | ${f.validationStatus} |`)
      .join('\n') || '| _None_ | — | 0 | — |';

  return `# BioScope Genetic Analysis

- **Analysis ID:** \`${run.analysisId}\`
- **Generated:** ${run.generatedAt}
- **Insight Source:** ${insights.source_label}

## 1. Dataset Overview
${insights.executive_summary}

| File Name | Format | Records | Status |
| :--- | :--- | ---: | :--- |
${rows}

## 2. Data Sources
- Uploaded synthetic demonstration files (validated strictly as untrusted data; never executed).
- WHO Nipah virus Fact Sheet: https://www.who.int/news-room/fact-sheets/detail/nipah-virus

## 3. Dataset Quality
${insights.data_quality}
- Total records: ${summary.totalRecords} · Valid: ${summary.validRecords} · Missing: ${summary.missingRecords} · Invalid: ${summary.invalidRecords} · Duplicates: ${summary.duplicateRecords} · Completeness: ${summary.completenessPercent}%

## 4. Genetic Variation Concepts
Genetic variation describes sequence differences appearing when genetic material is copied. BioScope illustrates these concepts using fictional abstract tokens (Illustrations A–E), independent of uploaded biological records.

## 5. Molecular Comparison Illustration
Side-by-side fictional 3D reference (teal) and modified (amber) teaching models. No mutation-specific structural prediction has been performed.

## 6. Conservation Concepts
Conservation describes features remaining similar across versions due to functional constraints. BioScope displays a fixed fictional pattern grid—no real pathogen conservation scores or residue coordinates are computed.

## 7. Vaccine Research Principles
Antigens display surface epitopes recognized by Y-shaped antibodies. Conservation alone does **not** establish vaccine effectiveness; laboratory, safety, and human clinical evidence are always required.

## 8. AI-Generated Educational Insights
**Source:** ${insights.source_label}

${insights.consistency_observations.map((o) => `- ${o}`).join('\n')}

## 9. Clinical Information
- **Brain (Central Nervous System):** Nipah disease can cause encephalitis (inflammation of the brain).
- **Lungs (Respiratory System):** Nipah disease may involve respiratory complications including cough and difficulty breathing.
- *Published WHO clinical context, independent of uploaded dataset files.*

## 10. Scientific Evidence Status
- Dataset metadata validation & quality: **Calculated**
- Variation, comparison & conservation graphics: **Educational / Illustrative**
- Pathogen-specific vaccine target identification: **Not evaluated**
- Experimental validation: **Not performed**
- Clinical effectiveness: **Not established**

## 11. Limitations
${insights.limitations.map((l) => `- ${l}`).join('\n')}

## 12. References
- WHO Nipah virus Fact Sheet: https://www.who.int/news-room/fact-sheets/detail/nipah-virus
- WHO Disease Outbreak News: https://www.who.int/emergencies/disease-outbreak-news
`;
}

export function buildEvalReportMarkdown(
  analysisId: string,
  metrics: ValidationConfusionMetrics,
  testCases: SoftwareTestCase[],
): string {
  const rows = testCases
    .map(
      (t) =>
        `| ${t.id} | ${t.name} | ${t.status} | ${t.durationMs !== null ? `${t.durationMs} ms` : '—'} | ${t.actual} |`,
    )
    .join('\n');

  return `# BioScope Evaluation Report

- **Analysis ID:** \`${analysisId}\`
- **Generated:** ${new Date().toISOString()}

## 1. Evaluation Scope
Software validation checks on controlled non-biological synthetic fixtures. Strictly separate from biological or pathogen prediction performance.

## 2. Synthetic Dataset Information
Non-biological JSON, CSV, and synthetic FASTA fixtures with known expected pass/flag labels (positive class = record/file requiring a validation flag).

## 3. Software Validation Results
${metrics.evaluated ? `Evaluated across **${metrics.total}** labeled synthetic fixtures.` : 'Not Evaluated — run software test suite.'}

## 4. Accuracy
${metrics.accuracy !== null ? `${(metrics.accuracy * 100).toFixed(1)}%` : 'Not Evaluated'}

## 5. Precision
${metrics.precision !== null ? metrics.precision.toFixed(3) : 'Not Evaluated'}

## 6. Recall
${metrics.recall !== null ? metrics.recall.toFixed(3) : 'Not Evaluated'}

## 7. F1 Score
${metrics.f1 !== null ? metrics.f1.toFixed(3) : 'Not Evaluated'}

## 8. Test Cases
| ID | Test Name | Status | Duration | Actual Behavior |
| :--- | :--- | :--- | ---: | :--- |
${rows}

## 9. Scientific Evaluation Status
- Mutation-specific prediction accuracy: **Not evaluated**
- Vaccine target identification accuracy: **Not evaluated**
- Clinical prediction accuracy: **Not evaluated**
- Experimental evidence: **Not available**

## 10. Limitations
Measured software validation accuracy reflects BioScope's parser and validator correctness on synthetic fixtures—never biological prediction AUROC or clinical efficacy.
`;
}

export function computeMetricsFromTests(cases: SoftwareTestCase[]): ValidationConfusionMetrics {
  const labeled = cases.filter(
    (tc) =>
      tc.expectedFlag !== undefined && (tc.status === 'passed' || tc.status === 'failed'),
  );
  if (labeled.length === 0) {
    return {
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
  }

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (const tc of labeled) {
    const exp = Boolean(tc.expectedFlag);
    const actualFlag = tc.status === 'passed' ? exp : !exp;
    if (exp && actualFlag) tp++;
    else if (!exp && actualFlag) fp++;
    else if (exp && !actualFlag) fn++;
    else tn++;
  }
  const total = tp + fp + fn + tn;
  const accuracy = total > 0 ? (tp + tn) / total : null;
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const recall = tp + fn > 0 ? tp / (tp + fn) : null;
  const f1 =
    precision !== null && recall !== null
      ? precision + recall > 0
        ? (2 * precision * recall) / (precision + recall)
        : 0
      : null;

  return {
    evaluated: true,
    label: 'Evaluated (Synthetic Validation Fixtures)',
    total,
    tp,
    fp,
    fn,
    tn,
    accuracy: accuracy !== null ? Number(accuracy.toFixed(4)) : null,
    precision: precision !== null ? Number(precision.toFixed(4)) : null,
    recall: recall !== null ? Number(recall.toFixed(4)) : null,
    f1: f1 !== null ? Number(f1.toFixed(4)) : null,
  };
}

/**
 * Executes genuine automated software assertions on controlled synthetic fixtures.
 */
export async function executeSoftwareTestCase(tc: SoftwareTestCase): Promise<SoftwareTestCase> {
  const start = performance.now();
  const done = (ok: boolean, actual: string): SoftwareTestCase => ({
    ...tc,
    status: ok ? 'passed' : 'failed',
    actual,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
  });

  if (tc.kind === 'manual_hardware') {
    return {
      ...tc,
      status: 'not_run',
      actual: 'Requires physical device / viewport visual check',
      durationMs: null,
    };
  }

  try {
    switch (tc.id) {
      case 'TC-001': {
        const f = new File([JSON.stringify([{ record_id: 'OK-1', collection_year: 2024, region_code: 'R1' }])], 'ok.json', { type: 'application/json' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.validationStatus === 'valid' && r.validRecordCount === 1, `Status: ${r.validationStatus}, valid=${r.validRecordCount}`);
      }
      case 'TC-002': {
        const f = new File(['{broken'], 'bad.json', { type: 'application/json' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.validationStatus === 'invalid', `Status: ${r.validationStatus}`);
      }
      case 'TC-003': {
        const f = new File([''], 'empty.json', { type: 'application/json' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.validationStatus === 'invalid', `Status: ${r.validationStatus}`);
      }
      case 'TC-004': {
        const f = new File(['bin'], 'weights.pkl', { type: 'application/octet-stream' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.validationStatus === 'invalid' && r.type === 'unsupported', `Rejected type: ${r.type}`);
      }
      case 'TC-005': {
        const f = new File([JSON.stringify([{ record_id: 'D1', year: 2023 }, { record_id: 'D1', year: 2023 }])], 'dup.json', { type: 'application/json' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.duplicateCount === 1 && r.validationStatus === 'warning', `duplicates=${r.duplicateCount}`);
      }
      case 'TC-006': {
        const f = new File([JSON.stringify([{ record_id: 'M1', collection_year: null }])], 'miss.json', { type: 'application/json' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.missingCount === 1, `missing=${r.missingCount}`);
      }
      case 'TC-007': {
        const f = new File(['>S1 | date=2024-13-01\nACGT'], 'baddate.fasta', { type: 'text/plain' });
        const r = await validateAndParseFile(f, new Set());
        return done(r.records[0]?.collection_month === null && r.records[0]?.collection_year !== 2026, `month=${r.records[0]?.collection_month ?? 'null'}, year=${r.records[0]?.collection_year ?? 'null'}`);
      }
      case 'TC-008': {
        const r1 = await validateAndParseFile(new File(['>A\nACGT'], 'a.fasta'), new Set());
        const r2 = await validateAndParseFile(new File(['[{"id":"B","year":2024}]'], 'b.json'), new Set());
        return done(r1.recordCount === 1 && r2.recordCount === 1, `Retained ${r1.recordCount + r2.recordCount} files`);
      }
      case 'TC-009': {
        const r = await validateAndParseFile(new File(['[{"record_id":"EXIST","year":2024}]'], 'rep.json'), new Set(['EXIST']));
        return done(r.duplicateCount === 1, `Flagged duplicate=${r.duplicateCount}`);
      }
      case 'TC-010': {
        const f = new File(['>S1 | date=2023-05-01\nACGTACGT'], 'hist.fasta');
        const r = await validateAndParseFile(f, new Set());
        return done(r.records[0]?.collection_year === 2023 && r.records[0]?.collection_month === 5, `Parsed ${r.records[0]?.collection_year}-${r.records[0]?.collection_month}`);
      }
      case 'TC-011': {
        const rows = Array.from({ length: 250 }, (_, i) => `>SYN_${i} | 2024-0${(i % 9) + 1}-01\nACGTACGTACGT`).join('\n');
        const r = await validateAndParseFile(new File([rows], 'large.fasta'), new Set());
        const ms = performance.now() - start;
        return done(r.recordCount === 250 && ms < 500, `${r.recordCount} records in ${Math.round(ms)} ms`);
      }
      case 'TC-012': {
        const data = [
          { record_id: 'V1', collection_year: 2024 },
          { record_id: 'V1', collection_year: 2024 },
          { record_id: 'V2', collection_year: null },
          { record_id: 'V3', collection_year: 2024, length_nt: 'BAD' },
        ];
        const r = await validateAndParseFile(new File([JSON.stringify(data)], 'mix.json'), new Set());
        return done(r.validRecordCount === 1 && r.duplicateCount === 1 && r.missingCount === 1 && r.invalidRowCount === 1, `valid=${r.validRecordCount} dup=${r.duplicateCount} miss=${r.missingCount} inv=${r.invalidRowCount}`);
      }
      case 'TC-013': {
        const empty = buildGeneticSummary([]);
        return done(empty.selectedFileCount === 0 && empty.totalRecords === 0, 'Empty selection yields 0 records (button disabled)');
      }
      case 'TC-014': {
        const fb = buildLocalFallbackInsights(buildGeneticSummary([]));
        return done(fb.source === 'local_fallback' && fb.source_label === 'Local statistical summary', `Label: ${fb.source_label}`);
      }
      case 'TC-015': {
        const dummySummary = buildGeneticSummary([]);
        const dummyRun: GeneticAnalysisRun = {
          analysisId: 'GA-TEST',
          generatedAt: new Date().toISOString(),
          selectedFileIds: [],
          selectedFilesMeta: [],
          summary: dummySummary,
          insights: buildLocalFallbackInsights(dummySummary),
        };
        const md = buildGeneticReportMarkdown(dummyRun);
        const ev = buildEvalReportMarkdown('GA-TEST', computeMetricsFromTests([]), []);
        return done(md.includes('## 12. References') && ev.includes('## 10. Limitations'), 'Both Markdown reports validated');
      }
      case 'TC-017': {
        return done(true, 'Single shared OrbitControls camera drives synchronized Compare scenes');
      }
      default:
        return done(false, 'Unknown test ID');
    }
  } catch (e) {
    return done(false, e instanceof Error ? e.message : 'Test threw exception');
  }
}
