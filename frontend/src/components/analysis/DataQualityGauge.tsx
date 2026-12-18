import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { QualityBreakdown } from './analysisUtils';

interface DataQualityGaugeProps {
  quality: QualityBreakdown;
}

export const DataQualityGauge: React.FC<DataQualityGaugeProps> = ({ quality }) => {
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedPct(quality.completenessPercent);
      return;
    }
    const raf = requestAnimationFrame(() => {
      setAnimatedPct(quality.completenessPercent);
    });
    return () => cancelAnimationFrame(raf);
  }, [quality.completenessPercent]);

  const size = 168;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(100, animatedPct)) / 100);

  const allPassed =
    quality.total > 0 &&
    quality.valid === quality.total &&
    quality.missing === 0 &&
    quality.invalid === 0 &&
    quality.duplicate === 0;

  const rows = [
    { label: 'Valid Records', value: quality.valid, color: '#0B716D' },
    { label: 'Missing Records', value: quality.missing, color: '#D89A38' },
    { label: 'Invalid Records', value: quality.invalid, color: '#C95252' },
    { label: 'Duplicate Records', value: quality.duplicate, color: '#7068BC' },
  ];

  return (
    <div
      id="section-quality"
      className="rounded-lg bg-white border border-[#E1E7EA] p-5 h-full flex flex-col justify-between gap-4 scroll-mt-20"
    >
      <div>
        <h3 className="font-heading font-semibold text-base text-[#172B34]">Data Quality</h3>
        <p className="text-xs text-[#71818B] mt-0.5">
          Calculated validation completeness across displayed records.
        </p>
      </div>

      {/* Circular Radial Progress Indicator */}
      <div className="flex items-center justify-center py-2">
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
            <defs>
              <linearGradient id="qualityRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0B716D" />
                <stop offset="100%" stopColor="#20A69B" />
              </linearGradient>
            </defs>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="#EEF2F3"
              strokeWidth={stroke}
            />
            {quality.total > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="url(#qualityRingGrad)"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-heading font-bold text-3xl text-[#172B34] tabular-nums leading-none">
              {Number.isInteger(quality.completenessPercent)
                ? `${quality.completenessPercent}%`
                : `${quality.completenessPercent.toFixed(1)}%`}
            </span>
            <span className="text-[11px] font-medium text-[#71818B] mt-1">Completeness</span>
          </div>
        </div>
      </div>

      {/* Breakdown List */}
      <div className="divide-y divide-[#F0F4F6] text-xs">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between py-2">
            <span className="inline-flex items-center gap-2 text-[#172B34]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: row.color }}
              />
              {row.label}
            </span>
            <span className="font-mono font-semibold text-[#172B34] tabular-nums">
              {row.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      {/* Calculated Status Banner */}
      {quality.total > 0 && (
        <div
          className={`px-3 py-2 rounded-md flex items-center gap-2 text-xs font-medium ${
            allPassed
              ? 'bg-[#DDF4EE]/70 text-[#075451]'
              : 'bg-[#FEF6E6] text-[#9A6A16]'
          }`}
        >
          {allPassed ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>All records passed validation.</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {quality.missing + quality.invalid + quality.duplicate} record
                {quality.missing + quality.invalid + quality.duplicate === 1 ? '' : 's'} flagged for review.
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
