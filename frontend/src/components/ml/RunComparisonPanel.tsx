import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertTriangle, Award, GitCompareArrows } from 'lucide-react';
import {
  MLCompareResponse,
  MLRunRecord,
  formatDuration,
  formatPct2,
  mlApi,
} from '../../services/mlApi';

interface RunComparisonPanelProps {
  runs: MLRunRecord[];
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  compareResult: MLCompareResponse | null;
  onResult: (res: MLCompareResponse | null) => void;
}

export const RunComparisonPanel: React.FC<RunComparisonPanelProps> = ({
  runs,
  compareIds,
  onToggleCompare,
  compareResult,
  onResult,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completed = runs.filter((r) => r.status === 'completed');

  const handleCompare = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mlApi.compareRuns(compareIds);
      onResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  const chartData =
    compareResult?.runs.map((r) => ({
      name: r.runId,
      train: r.trainAccuracy !== null ? Number((r.trainAccuracy * 100).toFixed(2)) : 0,
      val: r.valAccuracyMean !== null ? Number((r.valAccuracyMean * 100).toFixed(2)) : 0,
      test: r.testAccuracy !== null ? Number((r.testAccuracy * 100).toFixed(2)) : 0,
    })) ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-heading font-bold text-base text-[#172B34]">
              Compare Completed Runs (2 – 4)
            </h4>
            <p className="text-[11px] text-[#71818B] mt-0.5">
              Compare experiments strictly by cross-validation score when protocols match. Final test scores are never used to rank model selection.
            </p>
          </div>
          <button
            type="button"
            disabled={loading || compareIds.length < 2}
            onClick={handleCompare}
            className="px-4 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            {loading ? 'Comparing...' : `Compare (${compareIds.length}/4)`}
          </button>
        </div>

        {error && <div className="text-xs text-[#C95252]">{error}</div>}

        {completed.length < 2 ? (
          <div className="p-6 rounded-lg bg-[#F8FAFB] border border-dashed border-[#CBD5DA] text-center text-xs text-[#71818B]">
            Train at least two experiments to enable side-by-side comparison.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {completed.map((r) => {
              const checked = compareIds.includes(r.runId);
              return (
                <label
                  key={r.runId}
                  className={`p-3 rounded-lg border cursor-pointer text-xs space-y-0.5 transition-colors ${
                    checked
                      ? 'bg-[#F4FBF8] border-[#0B716D]'
                      : 'bg-[#F8FAFB] border-[#E1E7EA] hover:border-[#9CC3BE]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#0B716D]">{r.runId}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && compareIds.length >= 4}
                      onChange={() => onToggleCompare(r.runId)}
                      className="accent-[#0B716D] w-3.5 h-3.5"
                    />
                  </div>
                  <div className="font-medium text-[#172B34] truncate">{r.experimentName}</div>
                  <div className="text-[10.5px] text-[#71818B] font-mono">
                    {r.modelLabel} · {r.trainPct}/{r.testPct} · {r.cvFolds}F
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {compareResult && (
        <div className="space-y-5">
          {compareResult.warning && (
            <div className="p-3.5 rounded-lg bg-[#FCF5E6] border border-[#EFD7A7] text-[#8C5E14] text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{compareResult.warning}</span>
            </div>
          )}

          <div className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-3">
            <h4 className="font-heading font-bold text-sm text-[#172B34]">
              Grouped Accuracy Comparison (%)
            </h4>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5B6B73' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#5B6B73' }} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="train" name="Training Acc" fill="#0B716D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="val" name="Validation Acc" fill="#7068BC" radius={[4, 4, 0, 0]} />
                <Bar dataKey="test" name="Held-Out Test Acc" fill="#4776C7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto rounded-xl bg-white border border-[#E1E7EA]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F5F7F8] text-[#5B6B73] font-mono text-[10px] uppercase">
                <tr>
                  <th className="px-4 py-2.5">Metric</th>
                  {compareResult.runs.map((r) => (
                    <th key={r.runId} className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#0B716D]">{r.runId}</span>
                        {compareResult.bestValidationRunId === r.runId && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#DDF4EE] text-[#075451] text-[9px] font-semibold">
                            <Award className="w-2.5 h-2.5" /> Best Validation
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F3] font-mono text-[11px]">
                {[
                  ['Model', (r: MLRunRecord) => r.modelLabel],
                  ['Split / CV / Seed', (r: MLRunRecord) => `${r.trainPct}/${r.testPct} · ${r.cvFolds}F · s=${r.randomSeed}`],
                  ['Training Accuracy', (r: MLRunRecord) => formatPct2(r.trainAccuracy)],
                  ['Validation Mean', (r: MLRunRecord) => formatPct2(r.valAccuracyMean)],
                  ['Testing Accuracy', (r: MLRunRecord) => formatPct2(r.testAccuracy)],
                  ['Balanced Accuracy', (r: MLRunRecord) => formatPct2(r.balancedAccuracy)],
                  ['Precision', (r: MLRunRecord) => formatPct2(r.precision)],
                  ['Recall', (r: MLRunRecord) => formatPct2(r.recall)],
                  ['F1 Score', (r: MLRunRecord) => formatPct2(r.f1)],
                  ['AUROC', (r: MLRunRecord) => (r.auroc !== null ? r.auroc.toFixed(4) : 'Not Evaluated')],
                  ['Generalization Gap', (r: MLRunRecord) => (r.generalizationGap !== null ? `${(r.generalizationGap * 100).toFixed(2)} pts` : 'Not Evaluated')],
                  ['Training Duration', (r: MLRunRecord) => formatDuration(r.trainDurationMs)],
                ].map(([label, fn]) => (
                  <tr key={label as string} className="hover:bg-[#F8FAFB]">
                    <td className="px-4 py-2 font-sans font-medium text-[#4B5D67]">{label as string}</td>
                    {compareResult.runs.map((r) => (
                      <td key={r.runId} className="px-4 py-2 text-[#172B34]">
                        {(fn as (x: MLRunRecord) => string)(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
