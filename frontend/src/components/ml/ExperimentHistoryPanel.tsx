import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Search, Eye, GitCompareArrows, Copy, Download, Terminal } from 'lucide-react';
import { MLRunRecord, formatDuration, formatPct2 } from '../../services/mlApi';

interface ExperimentHistoryPanelProps {
  runs: MLRunRecord[];
  compareIds: string[];
  onViewRun: (runId: string) => void;
  onToggleCompare: (runId: string) => void;
  onDuplicateConfig: (run: MLRunRecord) => void;
  onDownloadReport: (runId: string) => void;
  onOpenCompareTab: () => void;
}

type MetricKey =
  | 'trainAccuracy'
  | 'valAccuracyMean'
  | 'testAccuracy'
  | 'precision'
  | 'recall'
  | 'f1'
  | 'auroc'
  | 'trainDurationMs';

const METRIC_LABELS: Record<MetricKey, string> = {
  trainAccuracy: 'Training Accuracy',
  valAccuracyMean: 'Validation Accuracy',
  testAccuracy: 'Testing Accuracy',
  precision: 'Precision',
  recall: 'Recall',
  f1: 'F1 Score',
  auroc: 'AUROC',
  trainDurationMs: 'Training Duration (ms)',
};

export const ExperimentHistoryPanel: React.FC<ExperimentHistoryPanelProps> = ({
  runs,
  compareIds,
  onViewRun,
  onToggleCompare,
  onDuplicateConfig,
  onDownloadReport,
  onOpenCompareTab,
}) => {
  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(1);
  const [metric, setMetric] = useState<MetricKey>('valAccuracyMean');
  const [logsRun, setLogsRun] = useState<MLRunRecord | null>(null);
  const pageSize = 8;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = runs.filter((r) => {
      if (modelFilter !== 'all' && r.modelName !== modelFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !r.runId.toLowerCase().includes(q) && !r.experimentName.toLowerCase().includes(q) && !r.modelLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return sortDesc ? list : [...list].reverse();
  }, [runs, search, modelFilter, statusFilter, sortDesc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const timelineData = useMemo(() => {
    return [...filtered]
      .reverse()
      .filter((r) => r[metric] !== null && r[metric] !== undefined)
      .map((r) => ({
        runId: r.runId,
        label: r.runId,
        model: r.modelLabel,
        value:
          metric === 'trainDurationMs'
            ? Number(r[metric])
            : metric === 'auroc'
              ? Number((r[metric] as number).toFixed(4))
              : Number(((r[metric] as number) * 100).toFixed(2)),
      }));
  }, [filtered, metric]);

  return (
    <div className="space-y-5">
      {/* Performance History Timeline */}
      <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">Performance History Timeline</h4>
            <p className="text-[11px] text-[#71818B]">
              Actual recorded measurements across stored SQLite experiment runs. Performance may rise, dip, or stay flat.
            </p>
          </div>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as MetricKey)}
            className="px-2.5 py-1.5 rounded-md border border-[#DCE3E6] bg-white text-xs text-[#172B34]"
          >
            {(Object.keys(METRIC_LABELS) as MetricKey[]).map((k) => (
              <option key={k} value={k}>
                {METRIC_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {timelineData.length === 0 ? (
          <div className="text-xs text-[#71818B] py-12 text-center bg-[#F8FAFB] rounded-lg border border-dashed border-[#CBD5DA]">
            No measured points for {METRIC_LABELS[metric]} yet. Train and test a model to populate the timeline.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={timelineData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <YAxis
                tick={{ fontSize: 10, fill: '#5B6B73' }}
                unit={metric === 'trainDurationMs' || metric === 'auroc' ? '' : '%'}
              />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
                formatter={(val: number) =>
                  metric === 'trainDurationMs'
                    ? `${val.toFixed(1)} ms`
                    : metric === 'auroc'
                      ? val.toFixed(4)
                      : `${val.toFixed(2)}%`
                }
              />
              <Line
                type="monotone"
                dataKey="value"
                name={METRIC_LABELS[metric]}
                stroke="#0B716D"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#0B716D' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>

      {/* Filters & Table */}
      <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#71818B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search run ID, name, model..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[#DCE3E6] text-xs"
              />
            </div>
            <select
              value={modelFilter}
              onChange={(e) => {
                setModelFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-md border border-[#DCE3E6] text-xs bg-white"
            >
              <option value="all">All Models</option>
              <option value="logistic_regression">Logistic Regression</option>
              <option value="decision_tree">Decision Tree</option>
              <option value="random_forest">Random Forest</option>
              <option value="sgd_classifier">SGD Classifier</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-md border border-[#DCE3E6] text-xs bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDesc((v) => !v)}
              className="px-2.5 py-1.5 rounded-md border border-[#DCE3E6] text-xs bg-white hover:border-[#0B716D]"
            >
              Sort: {sortDesc ? 'Newest' : 'Oldest'}
            </button>
          </div>

          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={onOpenCompareTab}
              className="px-3 py-1.5 rounded-md bg-[#0B716D] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <GitCompareArrows className="w-3.5 h-3.5" /> Compare Selected ({compareIds.length})
            </button>
          )}
        </div>

        <div className="overflow-x-auto border border-[#E1E7EA] rounded-lg">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-[#F5F7F8] text-[#5B6B73] font-mono text-[10px] uppercase whitespace-nowrap">
              <tr>
                <th className="px-2.5 py-2">Cmp</th>
                <th className="px-2.5 py-2">Run ID</th>
                <th className="px-2.5 py-2">Experiment</th>
                <th className="px-2.5 py-2">Model</th>
                <th className="px-2.5 py-2">Split</th>
                <th className="px-2.5 py-2">Records</th>
                <th className="px-2.5 py-2">Train Acc</th>
                <th className="px-2.5 py-2">Val Acc</th>
                <th className="px-2.5 py-2">Test Acc</th>
                <th className="px-2.5 py-2">F1</th>
                <th className="px-2.5 py-2">AUROC</th>
                <th className="px-2.5 py-2">Time</th>
                <th className="px-2.5 py-2">Status</th>
                <th className="px-2.5 py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F3] whitespace-nowrap">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-[#71818B]">
                    No matching experiments found.
                  </td>
                </tr>
              ) : (
                paged.map((r) => (
                  <tr key={r.runId} className="hover:bg-[#F8FAFB]">
                    <td className="px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(r.runId)}
                        disabled={!compareIds.includes(r.runId) && compareIds.length >= 4}
                        onChange={() => onToggleCompare(r.runId)}
                        className="accent-[#0B716D] w-3 h-3"
                        aria-label={`Select ${r.runId} for comparison`}
                      />
                    </td>
                    <td className="px-2.5 py-2 font-mono font-semibold text-[#0B716D]">
                      {r.runId}
                      {r.isVerificationRun && (
                        <span className="ml-1 px-1 py-0.5 rounded bg-[#EEF3FB] text-[#2F5597] text-[9px] font-normal">
                          VERIFY
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-medium text-[#172B34]">{r.experimentName}</td>
                    <td className="px-2.5 py-2 text-[#4B5D67]">{r.modelLabel}</td>
                    <td className="px-2.5 py-2 font-mono">{r.trainPct}/{r.testPct}</td>
                    <td className="px-2.5 py-2 font-mono text-[#71818B]">
                      {r.trainCount}/{r.testCount}
                    </td>
                    <td className="px-2.5 py-2 font-mono">{formatPct2(r.trainAccuracy)}</td>
                    <td className="px-2.5 py-2 font-mono">{formatPct2(r.valAccuracyMean)}</td>
                    <td className="px-2.5 py-2 font-mono font-semibold">{formatPct2(r.testAccuracy)}</td>
                    <td className="px-2.5 py-2 font-mono">{formatPct2(r.f1)}</td>
                    <td className="px-2.5 py-2 font-mono">{r.auroc !== null ? r.auroc.toFixed(4) : '—'}</td>
                    <td className="px-2.5 py-2 font-mono text-[#71818B]">{formatDuration(r.trainDurationMs)}</td>
                    <td className="px-2.5 py-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[9.5px] uppercase font-semibold ${
                          r.status === 'completed'
                            ? 'bg-[#DDF4EE] text-[#075451]'
                            : r.status === 'failed'
                              ? 'bg-[#FBECEC] text-[#9E2E2E]'
                              : 'bg-[#F5F7F8] text-[#5B6B73]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => onViewRun(r.runId)} title="View details" className="p-1 text-[#5B6B73] hover:text-[#0B716D]">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => onDuplicateConfig(r)} title="Duplicate config" className="p-1 text-[#5B6B73] hover:text-[#0B716D]">
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setLogsRun(r)} title="View logs" className="p-1 text-[#5B6B73] hover:text-[#0B716D]">
                          <Terminal className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => onDownloadReport(r.runId)} title="Download report" className="p-1 text-[#5B6B73] hover:text-[#0B716D]">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-[11px] font-mono text-[#71818B]">
            <span>
              Page {page} of {totalPages} ({filtered.length} runs)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 rounded border border-[#E1E7EA] disabled:opacity-40 bg-white"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded border border-[#E1E7EA] disabled:opacity-40 bg-white"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Logs modal */}
      {logsRun && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-[#0B1720] border border-[#1d3442] p-5 space-y-3 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="font-mono text-xs text-[#7ed0cd]">
                Execution Logs — {logsRun.runId} ({logsRun.modelLabel})
              </div>
              <button type="button" onClick={() => setLogsRun(null)} className="text-xs text-[#8eb0be] hover:text-white">
                Close
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto bg-[#071117] p-3 rounded font-mono text-[11px] space-y-1">
              {logsRun.logs.map((l, idx) => (
                <div key={idx}>
                  <span className="text-[#4e6f7d] mr-2">{l.timestamp.slice(11, 23)}</span>
                  <span className="text-[#52c4bc] mr-2">[{l.level}]</span>
                  <span>{l.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
