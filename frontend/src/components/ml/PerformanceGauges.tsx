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
} from 'recharts';
import { MLRunRecord, formatDuration, formatPct2 } from '../../services/mlApi';

interface PerformanceGaugesProps {
  run: MLRunRecord;
}

const GaugeCard: React.FC<{ label: string; value: number | null; color: string; sub: string }> = ({
  label,
  value,
  color,
  sub,
}) => {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const frac = value !== null ? Math.max(0, Math.min(1, value)) : 0;
  const dash = frac * circ;

  return (
    <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 flex flex-col items-center text-center gap-2">
      <div className="text-[11px] font-mono uppercase tracking-wider text-[#5B6B73]">{label}</div>
      <div className="relative w-28 h-28 flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="#EAF0F2" strokeWidth="9" />
          {value !== null && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circ - dash}`}
              className="transition-all duration-700"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono font-bold text-lg text-[#172B34] tabular-nums">
            {value !== null ? `${(value * 100).toFixed(2)}%` : '—'}
          </span>
          <span className="text-[9.5px] font-mono text-[#71818B]">
            {value !== null ? 'Measured' : 'Not Eval'}
          </span>
        </div>
      </div>
      <p className="text-[10.5px] text-[#71818B] leading-snug">{sub}</p>
    </div>
  );
};

export const PerformanceGauges: React.FC<PerformanceGaugesProps> = ({ run }) => {
  const baselineData = [
    { name: 'Training', value: run.trainAccuracy !== null ? Number((run.trainAccuracy * 100).toFixed(2)) : 0, color: '#0B716D' },
    { name: 'Validation', value: run.valAccuracyMean !== null ? Number((run.valAccuracyMean * 100).toFixed(2)) : 0, color: '#7068BC' },
    { name: 'Testing', value: run.testAccuracy !== null ? Number((run.testAccuracy * 100).toFixed(2)) : 0, color: '#4776C7' },
    { name: 'Majority Baseline', value: run.majorityBaseline !== null ? Number((run.majorityBaseline * 100).toFixed(2)) : 0, color: '#94A3B8' },
  ];

  const metricCards = [
    { label: 'Balanced Accuracy', value: formatPct2(run.balancedAccuracy), note: 'Average of sensitivity & specificity' },
    { label: 'Precision', value: formatPct2(run.precision), note: 'TP / (TP + FP) for Requires Review' },
    { label: 'Recall', value: formatPct2(run.recall), note: 'TP / (TP + FN) caught review cases' },
    { label: 'F1 Score', value: formatPct2(run.f1), note: 'Harmonic mean of Precision & Recall' },
    { label: 'AUROC', value: run.auroc !== null ? run.auroc.toFixed(4) : 'Not Evaluated', note: 'Ranking separation across thresholds' },
    { label: 'Generalization Gap', value: run.generalizationGap !== null ? `${(run.generalizationGap * 100).toFixed(2)} pts` : 'Not Evaluated', note: 'Training − Held-out Testing accuracy' },
    { label: 'Training Duration', value: formatDuration(run.trainDurationMs), note: 'Actual measured fit + CV duration' },
    { label: 'Testing Duration', value: formatDuration(run.testDurationMs), note: 'Held-out evaluation execution time' },
  ];

  return (
    <div className="space-y-5">
      {/* Three Radial Accuracy Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GaugeCard
          label="Training Accuracy"
          value={run.trainAccuracy}
          color="#0B716D"
          sub="Fit accuracy on allocated training partition"
        />
        <GaugeCard
          label="Validation Accuracy"
          value={run.valAccuracyMean}
          color="#7068BC"
          sub={`Mean across ${run.cvFolds}-fold StratifiedGroupKFold`}
        />
        <GaugeCard
          label="Testing Accuracy"
          value={run.testAccuracy}
          color="#4776C7"
          sub="Held-out accuracy on isolated test partition"
        />
      </div>

      {/* Baseline Comparison + Detailed Metric Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">
              Score vs. Majority-Class Baseline
            </h4>
            <p className="text-[11px] text-[#71818B]">
              Always compare raw accuracy to the majority-class baseline on imbalanced splits.
            </p>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={baselineData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#5B6B73' }} interval={0} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
                formatter={(v: number) => `${v.toFixed(2)}%`}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {baselineData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metricCards.map((m) => (
            <div key={m.label} className="rounded-lg bg-white border border-[#E1E7EA] p-3.5 flex flex-col justify-between gap-1">
              <div className="text-[10px] font-mono uppercase text-[#71818B]">{m.label}</div>
              <div className="font-mono font-bold text-base text-[#172B34] tabular-nums">{m.value}</div>
              <div className="text-[10px] text-[#71818B] leading-snug">{m.note}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
