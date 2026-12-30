import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  Legend,
} from 'recharts';
import { Download, AlertCircle, CheckCircle2, FileCode2, Clock } from 'lucide-react';
import { FastaQualityReport } from '../../services/fastaQualityApi';

interface FastaQualityPanelProps {
  report: FastaQualityReport;
  title?: string;
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const FastaQualityPanel: React.FC<FastaQualityPanelProps> = ({
  report,
  title = 'Real FASTA Dataset Quality Analysis',
}) => {
  const agg = report.aggregate;
  const ls = agg.lengthStats;

  return (
    <section
      data-testid="fasta-quality-panel"
      className="rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF2F3] pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[#0B716D]">
            <span>{report.engine}</span>
            <span className="px-2 py-0.5 rounded bg-[#DDF4EE] text-[#075451] font-semibold">
              {report.analysisId}
            </span>
            <span className="inline-flex items-center gap-1 text-[#64747D]">
              <Clock className="w-3 h-3" />
              {report.durationMs} ms
            </span>
          </div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">{title}</h3>
          <p className="text-[11px] text-[#64747D] max-w-2xl">{report.disclaimer}</p>
        </div>

        <button
          type="button"
          onClick={() => downloadMarkdown('FASTA_QUALITY_REPORT.md', report.reportMarkdown)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white text-xs font-semibold shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Download Report (.md)
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total Records" value={String(agg.totalRecords)} sub={`${agg.totalFiles} file(s)`} tone="neutral" />
        <KpiCard label="Valid Unique" value={String(agg.validRecords)} sub={`${agg.validPct}%`} tone="teal" />
        <KpiCard label="Invalid" value={String(agg.invalidRecords)} sub={`${agg.invalidPct}%`} tone="red" />
        <KpiCard label="Duplicate IDs" value={String(agg.duplicateIdRecords)} sub={`${agg.duplicateIdPct}%`} tone="indigo" />
        <KpiCard label="Missing IDs" value={String(agg.missingIdRecords)} sub={`${agg.missingIdPct}%`} tone="amber" />
        <KpiCard label="Empty Seq" value={String(agg.emptySequenceRecords)} sub={`${agg.emptySequencePct}%`} tone="amber" />
      </div>

      {/* Sequence Length Stats Strip */}
      <div className="rounded-lg bg-[#F8FAFB] border border-[#E1E7EA] px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <LenStat label="Min Length" value={ls.min !== null ? `${ls.min}` : 'N/A'} />
        <LenStat label="Max Length" value={ls.max !== null ? `${ls.max}` : 'N/A'} />
        <LenStat label="Mean Length" value={ls.mean !== null ? `${ls.mean}` : 'N/A'} />
        <LenStat label="Median Length" value={ls.median !== null ? `${ls.median}` : 'N/A'} />
        <LenStat label="Std Deviation" value={ls.std !== null ? `${ls.std}` : 'N/A'} />
        <LenStat label="Total Chars" value={ls.totalCharacters.toLocaleString()} />
      </div>

      {/* Backend-Generated Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Quality Breakdown Chart */}
        <div className="rounded-lg border border-[#E1E7EA] p-4 space-y-2">
          <div>
            <h4 className="font-heading font-semibold text-sm text-[#172B34]">
              Quality Breakdown
            </h4>
            <p className="text-[11px] text-[#71818B]">
              Counts computed by Biopython &amp; Pandas on uploaded FASTA records
            </p>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={report.charts.qualityBreakdown} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#5B6B73' }} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
                formatter={(val: number, _name, item) => [
                  `${val} (${item.payload.pct}%)`,
                  'Records',
                ]}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {report.charts.qualityBreakdown.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* NumPy Length Histogram */}
        <div className="rounded-lg border border-[#E1E7EA] p-4 space-y-2">
          <div>
            <h4 className="font-heading font-semibold text-sm text-[#172B34]">
              Sequence Length Distribution
            </h4>
            <p className="text-[11px] text-[#71818B]">
              Histogram bins computed by NumPy across non-empty sequences
            </p>
          </div>
          {report.charts.lengthHistogram.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={report.charts.lengthHistogram} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#5B6B73' }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5B6B73' }} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }} />
                <Bar dataKey="count" name="Records" fill="#4776C7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-xs text-[#71818B]">
              No non-empty sequences available for length distribution.
            </div>
          )}
        </div>
      </div>

      {/* File-wise Comparison Chart when multiple files exist */}
      {report.charts.fileComparison.length > 1 && (
        <div className="rounded-lg border border-[#E1E7EA] p-4 space-y-2">
          <h4 className="font-heading font-semibold text-sm text-[#172B34]">
            File-Wise Quality Comparison
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={report.charts.fileComparison} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis dataKey="filename" tick={{ fontSize: 10, fill: '#5B6B73' }} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="valid" name="Valid Unique" fill="#0B716D" radius={[4, 4, 0, 0]} />
              <Bar dataKey="duplicateId" name="Duplicate ID" fill="#7068BC" radius={[4, 4, 0, 0]} />
              <Bar dataKey="invalid" name="Invalid" fill="#C95252" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* File-Wise Aggregate Analysis Table */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#172B34] font-semibold">
          <FileCode2 className="w-3.5 h-3.5 text-[#0B716D]" />
          File-Wise Aggregate Analysis
        </div>
        <div className="overflow-x-auto border border-[#E1E7EA] rounded-lg">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-[#F5F7F8] text-[#5B6B73] font-mono text-[10px] uppercase whitespace-nowrap">
              <tr>
                <th className="px-3 py-2">File</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Valid</th>
                <th className="px-3 py-2">Invalid</th>
                <th className="px-3 py-2">Dup ID</th>
                <th className="px-3 py-2">Dup Seq</th>
                <th className="px-3 py-2">Missing ID</th>
                <th className="px-3 py-2">Empty</th>
                <th className="px-3 py-2">Mean Len</th>
                <th className="px-3 py-2">Valid %</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F3] font-mono whitespace-nowrap">
              {report.files.map((f) => (
                <tr key={f.filename} className="hover:bg-[#F8FAFB]">
                  <td className="px-3 py-2 font-semibold text-[#172B34]">{f.filename}</td>
                  <td className="px-3 py-2">{f.totalRecords}</td>
                  <td className="px-3 py-2 text-[#075451]">{f.validRecords}</td>
                  <td className="px-3 py-2 text-[#9E2E2E]">{f.invalidRecords}</td>
                  <td className="px-3 py-2 text-[#5B52A3]">{f.duplicateIdRecords}</td>
                  <td className="px-3 py-2 text-[#64747D]">{f.duplicateSequenceRecords}</td>
                  <td className="px-3 py-2 text-[#8C5E14]">{f.missingIdRecords}</td>
                  <td className="px-3 py-2 text-[#8C5E14]">{f.emptySequenceRecords}</td>
                  <td className="px-3 py-2">{f.meanLength ?? '—'}</td>
                  <td className="px-3 py-2 font-semibold">{f.validPct}%</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9.5px] uppercase font-semibold ${
                        f.status === 'valid'
                          ? 'bg-[#DDF4EE] text-[#075451]'
                          : f.status === 'warning'
                            ? 'bg-[#FCF5E6] text-[#8C5E14]'
                            : 'bg-[#FBECEC] text-[#9E2E2E]'
                      }`}
                    >
                      {f.status === 'valid' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertCircle className="w-3 h-3" />
                      )}
                      {f.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone: 'neutral' | 'teal' | 'red' | 'indigo' | 'amber';
}> = ({ label, value, sub, tone }) => {
  const color =
    tone === 'teal'
      ? 'text-[#075451]'
      : tone === 'red'
        ? 'text-[#9E2E2E]'
        : tone === 'indigo'
          ? 'text-[#5B52A3]'
          : tone === 'amber'
            ? 'text-[#8C5E14]'
            : 'text-[#172B34]';
  return (
    <div className="rounded-lg bg-[#F8FAFB] border border-[#E1E7EA] p-3">
      <div className="text-[10px] font-mono uppercase text-[#71818B]">{label}</div>
      <div className={`font-mono font-bold text-xl tabular-nums mt-0.5 ${color}`}>{value}</div>
      <div className="text-[10px] font-mono text-[#64747D]">{sub}</div>
    </div>
  );
};

const LenStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div className="text-[10px] font-mono uppercase text-[#71818B]">{label}</div>
    <div className="font-mono font-semibold text-sm text-[#172B34] tabular-nums">{value}</div>
  </div>
);
