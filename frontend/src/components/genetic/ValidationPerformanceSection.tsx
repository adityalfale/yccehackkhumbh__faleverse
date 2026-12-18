import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { SoftwareTestCase, ValidationConfusionMetrics } from '../../stores/useGeneticStore';

interface ValidationPerformanceSectionProps {
  metrics: ValidationConfusionMetrics;
  testCases: SoftwareTestCase[];
}

export const ValidationPerformanceSection: React.FC<ValidationPerformanceSectionProps> = ({
  metrics,
  testCases,
}) => {
  const accuracyPct = metrics.accuracy !== null ? Math.round(metrics.accuracy * 1000) / 10 : null;
  const r = 52;
  const circ = 2 * Math.PI * r;
  const offset = accuracyPct !== null ? circ * (1 - accuracyPct / 100) : circ;

  const prData = [
    { name: 'Precision', value: metrics.precision !== null ? Math.round(metrics.precision * 100) : 0, color: '#0B716D' },
    { name: 'Recall', value: metrics.recall !== null ? Math.round(metrics.recall * 100) : 0, color: '#4776C7' },
    { name: 'F1 Score', value: metrics.f1 !== null ? Math.round(metrics.f1 * 100) : 0, color: '#20A69B' },
  ];

  const statusData = [
    { name: 'Passed', count: testCases.filter((t) => t.status === 'passed').length, color: '#0B716D' },
    { name: 'Failed', count: testCases.filter((t) => t.status === 'failed').length, color: '#C95252' },
    { name: 'Warning', count: testCases.filter((t) => t.status === 'warning').length, color: '#D89A38' },
    { name: 'Not Run', count: testCases.filter((t) => t.status === 'not_run').length, color: '#94A3B8' },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">
            Validation Performance &amp; Accuracy
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Software validator checks on labeled synthetic fixtures (positive class = record requiring a flag). Not biological prediction accuracy.
          </p>
        </div>
        <span className="text-[10px] font-mono uppercase px-2 py-1 rounded bg-[#F5F7F8] border border-[#E1E7EA] text-[#71818B]">
          {metrics.evaluated ? `${metrics.total} labeled checks` : 'Not Evaluated'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Validation Accuracy Radial Gauge */}
        <div className="rounded-lg bg-white border border-[#E1E7EA] p-4 flex flex-col items-center justify-between gap-2">
          <div className="w-full text-xs font-heading font-semibold text-[#172B34]">
            Validator Pass Rate
          </div>
          <div className="relative w-32 h-32 flex items-center justify-center my-1">
            <svg width="128" height="128" viewBox="0 0 128 128" className="-rotate-90">
              <circle cx="64" cy="64" r={r} fill="none" stroke="#EEF2F3" strokeWidth="11" />
              <circle
                cx="64"
                cy="64"
                r={r}
                fill="none"
                stroke="#0B716D"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
                className="transition-[stroke-dashoffset] duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-heading font-bold text-xl text-[#172B34] tabular-nums">
                {accuracyPct !== null ? `${accuracyPct}%` : '—'}
              </span>
              <span className="text-[9.5px] font-mono text-[#71818B]">
                {accuracyPct !== null ? `${metrics.tp + metrics.tn}/${metrics.total} passed` : 'Not Evaluated'}
              </span>
            </div>
          </div>
          <div className="text-[10px] font-mono text-[#71818B] text-center">
            Unit checks · (TP + TN) / Total
          </div>
        </div>

        {/* 2. Precision / Recall / F1 Comparison */}
        <div className="rounded-lg bg-white border border-[#E1E7EA] p-4 flex flex-col gap-2">
          <div className="text-xs font-heading font-semibold text-[#172B34]">
            Precision, Recall &amp; F1 (%)
          </div>
          {!metrics.evaluated ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-xs text-[#71818B] bg-[#F8FAFB] rounded border border-dashed border-[#E1E7EA]">
              Run validation tests to calculate
            </div>
          ) : (
            <div className="h-[150px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={prData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF0" vertical={false} />
                  <XAxis dataKey="name" interval={0} tick={{ fontSize: 10, fill: '#71818B' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#71818B' }} tickLine={false} />
                  <Tooltip formatter={(val: number) => [`${val}%`, 'Score']} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {prData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. Confusion Matrix */}
        <div className="rounded-lg bg-white border border-[#E1E7EA] p-4 flex flex-col gap-2.5">
          <div className="text-xs font-heading font-semibold text-[#172B34]">
            Confusion Matrix
          </div>
          <div className="grid grid-cols-2 gap-2 flex-1 content-center font-mono text-center">
            <MatrixCell label="TP · Flag" value={metrics.tp} tone="teal" />
            <MatrixCell label="FN · Miss" value={metrics.fn} tone="red" />
            <MatrixCell label="FP · False" value={metrics.fp} tone="amber" />
            <MatrixCell label="TN · Valid" value={metrics.tn} tone="blue" />
          </div>
          <div className="text-[10px] font-mono text-[#71818B] text-center">
            Positive class = flagged record/file
          </div>
        </div>

        {/* 4. Test-Case Pass/Fail Chart */}
        <div className="rounded-lg bg-white border border-[#E1E7EA] p-4 flex flex-col gap-2">
          <div className="text-xs font-heading font-semibold text-[#172B34]">
            Test-Case Status
          </div>
          <div className="h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#71818B' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#71818B' }} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  {statusData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};

const MatrixCell: React.FC<{
  label: string;
  value: number;
  tone: 'teal' | 'red' | 'amber' | 'blue';
}> = ({ label, value, tone }) => {
  const cls =
    tone === 'teal'
      ? 'bg-[#DDF4EE] text-[#075451] border-[#BCE3D5]'
      : tone === 'red'
        ? 'bg-[#FBECEC] text-[#A83B3B] border-[#EECACA]'
        : tone === 'amber'
          ? 'bg-[#FEF6E6] text-[#9A6A16] border-[#F0DCAB]'
          : 'bg-[#EEF3FB] text-[#2F5597] border-[#C9DAF4]';
  return (
    <div className={`p-2.5 rounded-md border ${cls}`}>
      <div className="text-[9.5px] uppercase">{label}</div>
      <div className="font-bold text-xl tabular-nums mt-0.5">{value}</div>
    </div>
  );
};
