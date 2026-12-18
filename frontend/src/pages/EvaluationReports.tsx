import React, { useState } from 'react';
import {
  Download,
  FileText,
  FileJson,
  FileSpreadsheet,
  FileCode2,
  Play,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useDatasetStore } from '../stores/useDatasetStore';
import { HISTORICAL_OUTBREAKS, REFERENCES, SCIENTIFIC_GLOSSARY, WHO_FACT_SHEET } from '../data/nipahData';
import { computeLocalSyntheticEval, runBackendSyntheticEval } from '../services/api';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const EvaluationReports: React.FC = () => {
  const { files, getSummary, syntheticEvalResult, setSyntheticEvalResult } = useDatasetStore();
  const summary = getSummary();
  const [runningEval, setRunningEval] = useState(false);

  const handleRunSyntheticEval = async () => {
    setRunningEval(true);
    const backendRes = await runBackendSyntheticEval();
    if (backendRes.ok && backendRes.result) {
      setSyntheticEvalResult(backendRes.result);
    } else {
      setSyntheticEvalResult(computeLocalSyntheticEval());
    }
    setRunningEval(false);
  };

  const buildMarkdownReport = () => {
    const now = new Date().toISOString();
    return `# BioScope — Evaluation & Research Summary Report

**Generated:** ${now}
**Case Study:** Nipah virus (NiV)

## 1. Project Introduction
BioScope is an interactive research and immersive visualization platform presenting verified public health information, historical outbreak records, synthetic demonstration dataset validation, and stereoscopic 3D/VR educational anatomy.

## 2. Nipah Public Health Overview
- **Virus Name:** ${WHO_FACT_SHEET.virusName} (${WHO_FACT_SHEET.abbreviation})
- **Disease Category:** ${WHO_FACT_SHEET.diseaseCategory}
- **First Identified:** ${WHO_FACT_SHEET.firstIdentification}, ${WHO_FACT_SHEET.firstLocation}
- **Natural Reservoir:** ${WHO_FACT_SHEET.naturalReservoir}
- **Typical Incubation:** ${WHO_FACT_SHEET.incubationPeriod}
- **Estimated Case Fatality Rate:** ${WHO_FACT_SHEET.caseFatalityRate}
- **Treatment Status:** ${WHO_FACT_SHEET.treatmentStatus}
- **Vaccine Status:** ${WHO_FACT_SHEET.vaccineStatus}

## 3. Data Sources
- ${WHO_FACT_SHEET.sourceUrl}
- Uploaded Demonstration Files: ${summary.totalFiles}

## 4. Data Validation Results
- Total Demo Records: ${summary.totalDemoRecords}
- Valid Records: ${summary.validRecords}
- Missing Values: ${summary.missingValues}
- Duplicate Records: ${summary.duplicateRecords}
- Invalid Rows: ${summary.invalidRows}
- Completeness: ${summary.completenessPercent}%
- Validation Status: ${summary.status.toUpperCase()}

## 5. Historical Information
Selected published markers tracked: ${HISTORICAL_OUTBREAKS.length} (not a complete global surveillance database).

## 6. Educational Visualization Summary
- Interactive Full Human Body cutaway (layers: muscles, skeleton, arteries, veins, organs, outer tissue, labels)
- Clinical highlight pulse on Brain and Lungs (educational context only)
- Dedicated Brain & Lung exploration environments
- Full 360-degree Microscopic Educational Environment
- Custom Dual-Camera Stereoscopic Mobile VR + Gyroscope + Gaze Dwell + Bluetooth Remote mapping

## 7. Evaluation Methodology & 8. Available Calculated Metrics
- Status: **${syntheticEvalResult.label}**
${
  syntheticEvalResult.evaluated
    ? `- Method: ${syntheticEvalResult.method}
- Sample Size: ${syntheticEvalResult.sampleSize}
- AUROC: ${syntheticEvalResult.auroc}
- Recall: ${syntheticEvalResult.recall}
- Precision: ${syntheticEvalResult.precision}
- F1 Score: ${syntheticEvalResult.f1}
- Random Baseline AUROC: ${syntheticEvalResult.randomBaseline}`
    : '- Metrics: Not Evaluated (run optional synthetic non-biological demonstration to calculate metrics genuinely).'
}

## 9. Limitations
- Does NOT perform real Nipah mutation risk prediction, immune escape scoring, host-entry optimization, receptor affinity prediction, organ targeting, or infectious progression calculations.
- Educational illustrations do not establish causal relationships between mutations and organ outcomes.
- Physical Irusu Play VR optical calibration and live gyroscope testing require real Android hardware over HTTPS.

## 10. References
${REFERENCES.map((r) => `- ${r.title}: ${r.url} (${r.date})`).join('\n')}
`;
  };

  const downloadJSON = () => {
    const payload = {
      platform: 'BioScope',
      generated_at: new Date().toISOString(),
      case_study: WHO_FACT_SHEET,
      validation_summary: summary,
      files: files.map((f) => ({ name: f.name, type: f.type, size: f.size, status: f.validationStatus, records: f.recordCount })),
      historical_events_count: HISTORICAL_OUTBREAKS.length,
      evaluation: syntheticEvalResult,
      limitations: [
        'No pathogen prediction or immune escape scoring performed.',
        'Educational demonstrations clearly distinguished from published clinical data.',
      ],
      references: REFERENCES,
    };
    triggerDownload('bioscope_report.json', JSON.stringify(payload, null, 2), 'application/json');
  };

  const downloadCSV = () => {
    const header = 'section,metric,value\n';
    const rows = [
      ['validation', 'total_files', summary.totalFiles],
      ['validation', 'total_demo_records', summary.totalDemoRecords],
      ['validation', 'valid_records', summary.validRecords],
      ['validation', 'missing_values', summary.missingValues],
      ['validation', 'duplicate_records', summary.duplicateRecords],
      ['validation', 'invalid_rows', summary.invalidRows],
      ['validation', 'completeness_percent', summary.completenessPercent],
      ['evaluation', 'status', syntheticEvalResult.label],
      ['evaluation', 'auroc', syntheticEvalResult.auroc ?? 'Not Evaluated'],
      ['evaluation', 'recall', syntheticEvalResult.recall ?? 'Not Evaluated'],
      ['evaluation', 'precision', syntheticEvalResult.precision ?? 'Not Evaluated'],
      ['evaluation', 'f1', syntheticEvalResult.f1 ?? 'Not Evaluated'],
    ]
      .map((r) => r.join(','))
      .join('\n');
    triggerDownload('bioscope_report.csv', header + rows, 'text/csv');
  };

  const downloadMarkdown = () => {
    triggerDownload('EVAL_REPORT.md', buildMarkdownReport(), 'text/markdown');
  };

  const downloadPDF = async () => {
    // Try FastAPI ReportLab PDF endpoint first
    try {
      const res = await fetch('/api/reports/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          validation_summary: summary,
          evaluation: syntheticEvalResult,
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'BioScope_Report.pdf';
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Fallback: printable browser PDF dialog
    }
    const win = window.open('', '_blank', 'width=860,height=900');
    if (!win) {
      downloadMarkdown();
      return;
    }
    win.document.write(
      `<html><head><title>BioScope Evaluation Report</title><style>body{font-family:Inter,system-ui,sans-serif;padding:40px;color:#15242C;line-height:1.55;max-width:800px;margin:auto}pre{white-space:pre-wrap;font-family:inherit}</style></head><body><pre>${buildMarkdownReport().replace(/</g, '&lt;')}</pre><script>window.print();</script></body></html>`,
    );
    win.document.close();
  };

  const evalGlossary = SCIENTIFIC_GLOSSARY.filter((g) => g.category === 'Evaluation Methodology');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
            Page 05 · Transparency &amp; Export
          </div>
          <h2 className="font-heading font-bold text-2xl text-ink mt-0.5">
            Evaluation &amp; Reports
          </h2>
        </div>

        {/* Download buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={downloadPDF}
            className="px-3.5 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={downloadCSV}
            className="px-3 py-2 rounded bg-surface border border-line hover:border-accent/40 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-accent" /> CSV
          </button>
          <button
            onClick={downloadJSON}
            className="px-3 py-2 rounded bg-surface border border-line hover:border-accent/40 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-accent" /> JSON
          </button>
          <button
            onClick={downloadMarkdown}
            className="px-3 py-2 rounded bg-surface border border-line hover:border-accent/40 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileCode2 className="w-3.5 h-3.5 text-accent" /> EVAL_REPORT.md
          </button>
        </div>
      </div>

      {/* Summary Metadata Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-line border border-line rounded-lg overflow-hidden">
        <InfoCell label="Dataset Source" value={summary.totalFiles > 0 ? 'Uploaded / Sample' : 'None Loaded'} />
        <InfoCell label="Upload Count" value={`${summary.totalFiles} file(s)`} />
        <InfoCell label="Imported Records" value={`${summary.totalDemoRecords}`} />
        <InfoCell label="Completeness" value={summary.totalDemoRecords ? `${summary.completenessPercent}%` : '—'} />
        <InfoCell label="Validation Status" value={summary.status.toUpperCase()} />
        <InfoCell label="Historical Sources" value={`${HISTORICAL_OUTBREAKS.length} markers`} />
        <InfoCell label="Processing Time" value={summary.analysisDurationMs ? `${summary.analysisDurationMs} ms` : '—'} />
        <InfoCell label="Evaluation Status" value={syntheticEvalResult.label} highlight={!syntheticEvalResult.evaluated} />
      </div>

      {/* Genuine Evaluation Panel (Honest Not Evaluated State) */}
      <section className="p-6 rounded-xl bg-surface border border-line space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent">
              <ShieldCheck className="w-3.5 h-3.5" />
              Methodological Integrity Panel
            </div>
            <h3 className="font-heading font-bold text-lg text-ink">
              Classification Metric Demonstration
            </h3>
            <p className="text-xs text-muted max-w-2xl">
              BioScope never fabricates pathogen prediction metrics. By default, evaluation displays{' '}
              <strong>Not Evaluated</strong>. Optionally run a deterministic, non-biological numeric
              threshold demo to see genuinely calculated AUROC, Recall, Precision, and F1 values.
            </p>
          </div>
          <button
            onClick={handleRunSyntheticEval}
            disabled={runningEval}
            className="px-4 py-2 rounded bg-ink hover:bg-accent text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {runningEval ? 'Computing…' : 'Run Synthetic Non-Biological Demo'}
          </button>
        </div>

        {!syntheticEvalResult.evaluated ? (
          <div className="p-4 rounded-lg bg-canvas border border-line flex items-center gap-3 text-xs text-muted">
            <AlertCircle className="w-4 h-4 text-muted shrink-0" />
            <span>
              <strong className="text-ink">Not Evaluated</strong> — {syntheticEvalResult.disclaimer}
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <MetricCard label="AUROC" value={String(syntheticEvalResult.auroc)} />
              <MetricCard label="Recall" value={String(syntheticEvalResult.recall)} />
              <MetricCard label="Precision" value={String(syntheticEvalResult.precision)} />
              <MetricCard label="F1 Score" value={String(syntheticEvalResult.f1)} />
              <MetricCard label="Random Baseline" value={String(syntheticEvalResult.randomBaseline)} />
            </div>
            <div className="p-3 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
              <strong>{syntheticEvalResult.label}:</strong> {syntheticEvalResult.disclaimer}{' '}
              <span className="font-mono">({syntheticEvalResult.method})</span>
            </div>
          </div>
        )}
      </section>

      {/* Evaluation Terminology Explanations */}
      <section className="space-y-3">
        <h3 className="font-heading font-bold text-base text-ink flex items-center gap-2">
          <FileText className="w-4 h-4 text-accent" />
          Evaluation Concepts Reference
        </h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {evalGlossary.map((g) => (
            <div key={g.id} className="p-4 rounded-lg bg-surface border border-line">
              <h4 className="font-heading font-semibold text-sm text-ink">{g.term}</h4>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">{g.definition}</p>
              <p className="mt-2 pt-2 border-t border-line text-[11px] text-ink/75">
                {g.teachingExample}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

const InfoCell: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <div className="bg-surface p-3.5">
    <div className="text-[10px] font-mono uppercase text-muted">{label}</div>
    <div className={`mt-1 text-xs font-mono font-semibold truncate ${highlight ? 'text-muted' : 'text-ink'}`}>
      {value}
    </div>
  </div>
);

const MetricCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="p-3.5 rounded-lg bg-accent-subtle border border-accent/20">
    <div className="text-[10px] font-mono uppercase text-accent">{label}</div>
    <div className="mt-1 font-mono font-bold text-xl text-ink">{value}</div>
  </div>
);
