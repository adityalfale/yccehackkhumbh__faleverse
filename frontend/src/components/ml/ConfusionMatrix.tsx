import React, { useState } from 'react';
import { MLEvaluationRecord } from '../../services/mlApi';

interface ConfusionMatrixProps {
  evaluation: MLEvaluationRecord;
}

type CellKey = 'tn' | 'fp' | 'fn' | 'tp';

export const ConfusionMatrix: React.FC<ConfusionMatrixProps> = ({ evaluation }) => {
  const [normalized, setNormalized] = useState(false);
  const [activeCell, setActiveCell] = useState<CellKey | null>(null);
  const cm = evaluation.confusionMatrix;

  const actualNegTotal = Math.max(1, cm.tn + cm.fp);
  const actualPosTotal = Math.max(1, cm.fn + cm.tp);

  const cellVal = (key: CellKey) => {
    const raw = cm[key];
    const rowTot = key === 'tn' || key === 'fp' ? actualNegTotal : actualPosTotal;
    const pct = ((raw / rowTot) * 100).toFixed(1);
    return { raw, pct };
  };

  const cells: { key: CellKey; title: string; meaning: string; bg: string; border: string; text: string }[] = [
    { key: 'tn', title: 'True Negative (TN)', meaning: 'Acceptable correctly cleared', bg: 'bg-[#EEF5F4]', border: 'border-[#BFE0D9]', text: 'text-[#075451]' },
    { key: 'fp', title: 'False Positive (FP)', meaning: 'Acceptable flagged for review', bg: 'bg-[#FCF5E6]', border: 'border-[#EFD7A7]', text: 'text-[#8C5E14]' },
    { key: 'fn', title: 'False Negative (FN)', meaning: 'Review case missed', bg: 'bg-[#FBECEC]', border: 'border-[#ECC2C2]', text: 'text-[#9E2E2E]' },
    { key: 'tp', title: 'True Positive (TP)', meaning: 'Review case caught', bg: 'bg-[#E9F1FC]', border: 'border-[#BDCEF0]', text: 'text-[#244E91]' },
  ];

  const samples = activeCell ? evaluation.cellSamples[activeCell] ?? [] : [];

  return (
    <div className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-heading font-bold text-sm text-[#172B34]">Confusion Matrix</h4>
          <p className="text-[11px] text-[#71818B]">
            Positive class: <strong className="text-[#172B34]">Requires Review</strong> · Total = {cm.total} test records. Click any cell to inspect sample records.
          </p>
        </div>
        <div className="inline-flex rounded-md border border-[#E1E7EA] bg-[#F5F7F8] p-0.5 text-[10.5px] font-mono">
          <button
            type="button"
            onClick={() => setNormalized(false)}
            className={`px-2.5 py-1 rounded ${!normalized ? 'bg-white text-[#0B716D] font-semibold shadow-sm' : 'text-[#71818B]'}`}
          >
            Raw Counts
          </button>
          <button
            type="button"
            onClick={() => setNormalized(true)}
            className={`px-2.5 py-1 rounded ${normalized ? 'bg-white text-[#0B716D] font-semibold shadow-sm' : 'text-[#71818B]'}`}
          >
            Row-Normalized %
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[360px] grid grid-cols-[110px_1fr_1fr] gap-2.5 items-stretch text-xs">
          <div />
          <div className="text-center font-mono text-[10px] uppercase text-[#5B6B73]">
            Predicted: Acceptable
          </div>
          <div className="text-center font-mono text-[10px] uppercase text-[#5B6B73]">
            Predicted: Requires Review
          </div>

          <div className="flex items-center justify-end pr-2 font-mono text-[10px] uppercase text-[#5B6B73] text-right">
            Actual: Acceptable
          </div>
          {cells.slice(0, 2).map((c) => {
            const v = cellVal(c.key);
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setActiveCell(activeCell === c.key ? null : c.key)}
                className={`p-4 rounded-lg border text-left transition-all ${c.bg} ${c.border} ${
                  activeCell === c.key ? 'ring-2 ring-[#0B716D]' : 'hover:brightness-[0.98]'
                }`}
              >
                <div className={`font-mono text-[10px] font-semibold uppercase ${c.text}`}>{c.title}</div>
                <div className={`font-mono font-bold text-2xl tabular-nums mt-1 ${c.text}`}>
                  {normalized ? `${v.pct}%` : v.raw}
                </div>
                <div className="text-[10.5px] text-[#5B6B73] mt-0.5">
                  {normalized ? `${v.raw} records` : `${v.pct}% of actual row`} · {c.meaning}
                </div>
              </button>
            );
          })}

          <div className="flex items-center justify-end pr-2 font-mono text-[10px] uppercase text-[#5B6B73] text-right">
            Actual: Requires Review
          </div>
          {cells.slice(2, 4).map((c) => {
            const v = cellVal(c.key);
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setActiveCell(activeCell === c.key ? null : c.key)}
                className={`p-4 rounded-lg border text-left transition-all ${c.bg} ${c.border} ${
                  activeCell === c.key ? 'ring-2 ring-[#0B716D]' : 'hover:brightness-[0.98]'
                }`}
              >
                <div className={`font-mono text-[10px] font-semibold uppercase ${c.text}`}>{c.title}</div>
                <div className={`font-mono font-bold text-2xl tabular-nums mt-1 ${c.text}`}>
                  {normalized ? `${v.pct}%` : v.raw}
                </div>
                <div className="text-[10.5px] text-[#5B6B73] mt-0.5">
                  {normalized ? `${v.raw} records` : `${v.pct}% of actual row`} · {c.meaning}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Click-to-inspect synthetic records table */}
      {activeCell && (
        <div className="pt-3 border-t border-[#EEF2F3] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#172B34] uppercase">
              Sample Synthetic Records — {activeCell.toUpperCase()} ({samples.length} shown)
            </span>
            <button
              type="button"
              onClick={() => setActiveCell(null)}
              className="text-[11px] text-[#0B716D] hover:underline"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto border border-[#E1E7EA] rounded-lg">
            <table className="w-full text-[11px] font-mono text-left">
              <thead className="bg-[#F5F7F8] text-[#5B6B73] uppercase text-[10px]">
                <tr>
                  <th className="px-2.5 py-2">Record</th>
                  <th className="px-2.5 py-2">Group</th>
                  <th className="px-2.5 py-2">Dept</th>
                  <th className="px-2.5 py-2">Channel</th>
                  <th className="px-2.5 py-2">Completeness</th>
                  <th className="px-2.5 py-2">Format</th>
                  <th className="px-2.5 py-2">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F3]">
                {samples.map((s) => (
                  <tr key={s.record_id} className="hover:bg-[#F8FAFB]">
                    <td className="px-2.5 py-1.5 text-[#172B34] font-semibold">{s.record_id}</td>
                    <td className="px-2.5 py-1.5 text-[#71818B]">{s.group_id}</td>
                    <td className="px-2.5 py-1.5">{s.department}</td>
                    <td className="px-2.5 py-1.5">{s.channel}</td>
                    <td className="px-2.5 py-1.5">{s.completeness_ratio ?? 'NaN'}</td>
                    <td className="px-2.5 py-1.5">{s.format_score ?? 'NaN'}</td>
                    <td className="px-2.5 py-1.5 text-[#0B716D]">{s.score.toFixed(3)}</td>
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
