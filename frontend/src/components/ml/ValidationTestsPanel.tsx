import React, { useState } from 'react';
import { CheckCircle2, XCircle, Play, RotateCcw, Download } from 'lucide-react';
import { MLValidationTestResult, mlApi, triggerTextDownload } from '../../services/mlApi';

interface ValidationTestsPanelProps {
  results: MLValidationTestResult[];
  onResults: (res: MLValidationTestResult[]) => void;
}

export const ValidationTestsPanel: React.FC<ValidationTestsPanelProps> = ({ results, onResults }) => {
  const [running, setRunning] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runSuite = async (ids?: string[]) => {
    setRunning(true);
    setError(null);
    try {
      const resp = await mlApi.runValidationTests(ids);
      if (ids && ids.length > 0 && results.length > 0) {
        const merged = results.map((r) => resp.results.find((u) => u.id === r.id) ?? r);
        onResults(merged);
      } else {
        onResults(resp.results);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to execute validation tests.');
    } finally {
      setRunning(false);
    }
  };

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const failedIds = results.filter((r) => r.status === 'failed').map((r) => r.id);
  const passedCount = results.filter((r) => r.status === 'passed').length;

  const downloadReport = () => {
    const lines = [
      '# Software Validation Test Report',
      '',
      `Passed: ${passedCount} / ${results.length}`,
      '',
      '> Software validation pass rate is separate from ML prediction accuracy.',
      '',
      '| Test ID | Name | Expected | Actual | Time (ms) | Status |',
      '|---|---|---|---|---|---|',
      ...results.map((r) => `| ${r.id} | ${r.name} | ${r.expected} | ${r.actual} | ${r.durationMs} | ${r.status.toUpperCase()} |`),
    ].join('\n');
    triggerTextDownload('ML_VALIDATION_TESTS.md', lines);
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-heading font-bold text-base text-[#172B34]">
            Automated Validation Tests (TC-001 – TC-020)
          </h4>
          <p className="text-[11px] text-[#71818B] mt-0.5">
            Verifies dataset schema, duplicate group isolation, train-only preprocessing, metric math, and SQLite persistence. Separate from ML model accuracy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            disabled={running}
            onClick={() => runSuite()}
            className="px-3 py-1.5 rounded bg-[#0B716D] hover:bg-[#075451] disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Run All Tests'}
          </button>
          <button
            type="button"
            disabled={running || selectedIds.length === 0}
            onClick={() => runSuite(selectedIds)}
            className="px-3 py-1.5 rounded bg-white border border-[#E1E7EA] hover:border-[#0B716D] disabled:opacity-45 text-[#172B34] font-medium"
          >
            Run Selected ({selectedIds.length})
          </button>
          <button
            type="button"
            disabled={running || failedIds.length === 0}
            onClick={() => runSuite(failedIds)}
            className="px-3 py-1.5 rounded bg-white border border-[#E1E7EA] hover:border-[#0B716D] disabled:opacity-45 text-[#172B34] font-medium inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Retry Failed
          </button>
          <button
            type="button"
            disabled={results.length === 0}
            onClick={downloadReport}
            className="px-3 py-1.5 rounded bg-white border border-[#E1E7EA] hover:border-[#0B716D] disabled:opacity-45 text-[#172B34] font-medium inline-flex items-center gap-1"
          >
            <Download className="w-3 h-3" /> Download Report
          </button>
        </div>
      </div>

      {error && <div className="text-xs text-[#C95252]">{error}</div>}

      {results.length === 0 ? (
        <div className="p-6 rounded-lg bg-[#F8FAFB] border border-dashed border-[#CBD5DA] text-center text-xs text-[#71818B]">
          No software validation tests executed yet. Click <strong>Run All Tests</strong> to verify all 20 backend checks genuinely.
        </div>
      ) : (
        <>
          <div className="text-[11px] font-mono text-[#4B5D67]">
            Software Pass Rate:{' '}
            <strong className="text-[#0B716D]">
              {passedCount} / {results.length} ({((passedCount / results.length) * 100).toFixed(1)}%)
            </strong>
          </div>
          <div className="overflow-x-auto border border-[#E1E7EA] rounded-lg">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-[#F5F7F8] text-[#5B6B73] font-mono text-[10px] uppercase">
                <tr>
                  <th className="px-3 py-2 w-8" />
                  <th className="px-3 py-2">ID</th>
                  <th className="px-3 py-2">Test Name</th>
                  <th className="px-3 py-2">Expected</th>
                  <th className="px-3 py-2">Actual Result</th>
                  <th className="px-3 py-2 text-right">Time</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F3]">
                {results.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFB]">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggle(r.id)}
                        className="accent-[#0B716D] w-3 h-3"
                      />
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-[#0B716D]">{r.id}</td>
                    <td className="px-3 py-2 font-medium text-[#172B34]">{r.name}</td>
                    <td className="px-3 py-2 text-[#5B6B73]">{r.expected}</td>
                    <td className="px-3 py-2 font-mono text-[#4B5D67]">{r.actual}</td>
                    <td className="px-3 py-2 font-mono text-right text-[#71818B]">{r.durationMs} ms</td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] uppercase font-semibold ${
                          r.status === 'passed'
                            ? 'bg-[#DDF4EE] text-[#075451]'
                            : 'bg-[#FBECEC] text-[#9E2E2E]'
                        }`}
                      >
                        {r.status === 'passed' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
