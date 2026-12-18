import React, { useState } from 'react';
import { Play, RotateCcw, Download, Eye, X, CheckCircle2, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { SoftwareTestCase, TestStatus } from '../../stores/useGeneticStore';

interface SoftwareTestCasesProps {
  testCases: SoftwareTestCase[];
  isRunning: boolean;
  onRunAll: () => void;
  onRunSelected: (ids: string[]) => void;
  onRetestFailed: () => void;
  onDownloadReport: () => void;
}

const STATUS_META: Record<TestStatus, { label: string; cls: string; icon: React.ReactNode }> = {
  passed: { label: 'Passed', cls: 'bg-[#E3F5EE] text-[#075451] border-[#BCE3D5]', icon: <CheckCircle2 className="w-3 h-3" /> },
  failed: { label: 'Failed', cls: 'bg-[#FBECEC] text-[#A83B3B] border-[#EECACA]', icon: <XCircle className="w-3 h-3" /> },
  warning: { label: 'Warning', cls: 'bg-[#FEF6E6] text-[#9A6A16] border-[#F0DCAB]', icon: <AlertTriangle className="w-3 h-3" /> },
  not_run: { label: 'Not Run', cls: 'bg-[#F5F7F8] text-[#71818B] border-[#E1E7EA]', icon: <Clock className="w-3 h-3" /> },
  running: { label: 'Running', cls: 'bg-[#EEF3FB] text-[#4776C7] border-[#C9DAF4]', icon: <Clock className="w-3 h-3 animate-spin" /> },
};

export const SoftwareTestCases: React.FC<SoftwareTestCasesProps> = ({
  testCases,
  isRunning,
  onRunAll,
  onRunSelected,
  onRetestFailed,
  onDownloadReport,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailCase, setDetailCase] = useState<SoftwareTestCase | null>(null);

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const hasFailed = testCases.some((t) => t.status === 'failed');

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E1E7EA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading font-bold text-base text-[#172B34]">
            Test Cases &amp; Validation Results
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Genuine automated assertions (TC-001–TC-015, TC-017) separated from manual/hardware checks (TC-016, TC-018).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={isRunning}
            onClick={onRunAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-45 text-white font-semibold"
          >
            <Play className="w-3.5 h-3.5" />
            Run All Tests
          </button>
          <button
            type="button"
            disabled={isRunning || selectedIds.length === 0}
            onClick={() => onRunSelected(selectedIds)}
            className="px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-white hover:border-[#0B716D]/50 disabled:opacity-40 font-medium text-[#172B34]"
          >
            Run Selected ({selectedIds.length})
          </button>
          {hasFailed && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onRetestFailed}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#C95252]/40 text-[#A83B3B] bg-[#FBECEC] font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retest Failed
            </button>
          )}
          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-[#F5F7F8] hover:border-[#0B716D]/50 font-medium text-[#172B34]"
          >
            <Download className="w-3.5 h-3.5 text-[#0B716D]" />
            Download Test Report
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-left text-xs min-w-[780px] border-collapse">
          <thead className="sticky top-0 z-10 bg-white border-b border-[#E1E7EA]">
            <tr className="text-[10px] font-mono uppercase tracking-wider text-[#71818B]">
              <th className="px-3 py-2.5 w-10" />
              <th className="px-3 py-2.5">Test ID</th>
              <th className="px-3 py-2.5">Test Name</th>
              <th className="px-3 py-2.5">Expected Behavior</th>
              <th className="px-3 py-2.5">Actual Behavior</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Duration</th>
              <th className="px-3 py-2.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F3]">
            {testCases.map((tc) => {
              const sm = STATUS_META[tc.status];
              return (
                <tr key={tc.id} className="hover:bg-[#F5F8F9]">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(tc.id)}
                      onChange={() => toggle(tc.id)}
                      aria-label={`Select ${tc.id}`}
                      className="accent-[#0B716D]"
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#172B34] whitespace-nowrap">
                    {tc.id}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[#172B34]">
                    <div>{tc.name}</div>
                    {tc.kind === 'manual_hardware' && (
                      <span className="text-[9.5px] font-mono text-[#71818B] uppercase">
                        Manual / Hardware
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#71818B]">{tc.expected}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#4B5D67]">{tc.actual}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${sm.cls}`}>
                      {sm.icon}
                      {sm.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[#71818B] tabular-nums whitespace-nowrap">
                    {tc.durationMs !== null ? `${tc.durationMs} ms` : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setDetailCase(tc)}
                      className="p-1 rounded text-[#71818B] hover:text-[#0B716D]"
                      aria-label={`View details for ${tc.id}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {detailCase && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E1E7EA] shadow-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#EEF2F3] pb-2.5">
              <div>
                <div className="font-mono text-[10px] text-[#0B716D] font-semibold">{detailCase.id}</div>
                <h4 className="font-heading font-bold text-sm text-[#172B34]">{detailCase.name}</h4>
              </div>
              <button onClick={() => setDetailCase(null)} className="p-1 text-[#71818B] hover:text-[#172B34]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#4B5D67] leading-relaxed">{detailCase.details}</p>
            <div className="p-3 rounded bg-[#F5F7F8] border border-[#E1E7EA] space-y-1 font-mono text-[11px]">
              <div><span className="text-[#71818B]">Expected:</span> {detailCase.expected}</div>
              <div><span className="text-[#71818B]">Actual:</span> {detailCase.actual}</div>
              <div><span className="text-[#71818B]">Category:</span> {detailCase.kind}</div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
