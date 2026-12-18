import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Database, CheckCircle2, Calendar, ShieldCheck } from 'lucide-react';
import { DemoRecord } from '../../types';
import { QualityBreakdown, formatDateSpan, getRecordYearMonthKey } from './analysisUtils';

interface DatasetSummaryCardsProps {
  records: DemoRecord[];
  quality: QualityBreakdown;
  sourceFileCount: number;
}

function useCountUp(target: number, duration = 600): number {
  const [display, setDisplay] = useState<number>(target);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || hasAnimatedRef.current) {
      setDisplay(target);
      return;
    }
    hasAnimatedRef.current = true;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(target * eased * 10) / 10);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setDisplay(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return display;
}

export const DatasetSummaryCards: React.FC<DatasetSummaryCardsProps> = ({
  records,
  quality,
  sourceFileCount,
}) => {
  const span = useMemo(() => formatDateSpan(records), [records]);

  const animatedTotal = Math.round(useCountUp(quality.total, 600));
  const animatedValid = Math.round(useCountUp(quality.valid, 600));
  const animatedYears = Math.round(useCountUp(span.yearCount, 550));
  const animatedCompleteness = useCountUp(quality.completenessPercent, 650);

  // Real cumulative sparkline points derived strictly from supplied record dates
  const sparklinePath = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      const key = getRecordYearMonthKey(r) ?? (r.collection_year ? `${r.collection_year}` : null);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const keys = Array.from(counts.keys()).sort();
    if (keys.length < 2) return null;
    let running = 0;
    const pts = keys.map((k) => {
      running += counts.get(k) ?? 0;
      return running;
    });
    const maxVal = Math.max(...pts, 1);
    const w = 112;
    const h = 28;
    const coords = pts.map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - 3 - ((v / maxVal) * (h - 6));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: `M ${coords.join(' L ')}`,
      area: `M 0,${h} L ${coords.join(' L ')} L ${w},${h} Z`,
    };
  }, [records]);

  const yearSegments = useMemo(() => {
    if (span.years.length === 0) return [];
    const map = new Map<number, number>();
    for (const r of records) {
      if (r.collection_year) map.set(r.collection_year, (map.get(r.collection_year) ?? 0) + 1);
    }
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0) || 1;
    return span.years.map((y, idx) => ({
      year: y,
      count: map.get(y) ?? 0,
      pct: ((map.get(y) ?? 0) / total) * 100,
      color: ['#0B716D', '#20A69B', '#4776C7', '#7068BC'][idx % 4],
    }));
  }, [records, span.years]);

  const validPct = quality.total > 0 ? Math.round((quality.valid / quality.total) * 1000) / 10 : 0;
  const ringR = 16;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - Math.max(0, Math.min(100, quality.completenessPercent)) / 100);

  const qualityLabel =
    quality.total === 0
      ? 'No records'
      : quality.completenessPercent === 100 && quality.duplicate === 0 && quality.invalid === 0
        ? 'All valid'
        : quality.completenessPercent >= 80
          ? 'Good quality'
          : 'Needs review';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* CARD 1: TOTAL RECORDS */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.02 }}
        className="rounded-lg bg-white border border-[#E1E7EA] p-5 hover:border-[#0B716D]/35 hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#71818B]">
              Total Records
            </div>
            <div className="mt-1.5 font-heading font-bold text-3xl text-[#172B34] tabular-nums leading-none">
              {animatedTotal.toLocaleString()}
            </div>
          </div>
          <div className="w-9 h-9 rounded-md bg-[#DDF4EE] text-[#0B716D] flex items-center justify-center shrink-0">
            <Database className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-3 pt-2 border-t border-[#F0F4F6]">
          <span className="text-xs text-[#71818B]">
            <strong className="font-mono text-[#172B34] tabular-nums">{sourceFileCount}</strong>{' '}
            source file{sourceFileCount === 1 ? '' : 's'}
          </span>
          {sparklinePath ? (
            <svg width="112" height="28" viewBox="0 0 112 28" className="shrink-0 overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#20A69B" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#20A69B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={sparklinePath.area} fill="url(#sparkFill)" />
              <path d={sparklinePath.line} fill="none" stroke="#0B716D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <span className="text-[11px] font-mono text-[#71818B]">Static snapshot</span>
          )}
        </div>
      </motion.div>

      {/* CARD 2: VALID RECORDS */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.08 }}
        className="rounded-lg bg-white border border-[#E1E7EA] p-5 hover:border-[#20A69B]/45 hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#71818B]">
              Valid Records
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-heading font-bold text-3xl text-[#172B34] tabular-nums leading-none">
                {animatedValid.toLocaleString()}
              </span>
              <span className="text-xs font-mono font-semibold text-[#0B716D] tabular-nums">
                {validPct}%
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-md bg-[#EBF7F5] text-[#075451] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="space-y-1.5 pt-2 border-t border-[#F0F4F6]">
          <div className="w-full h-1.5 rounded-full bg-[#EEF2F3] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0B716D] to-[#20A69B] transition-[width] duration-700"
              style={{ width: `${validPct}%` }}
            />
          </div>
          <div className="text-[11px] text-[#71818B] flex justify-between">
            <span>Schema validation</span>
            <span className="font-mono text-[#172B34] tabular-nums">
              {quality.valid}/{quality.total}
            </span>
          </div>
        </div>
      </motion.div>

      {/* CARD 3: DATA COVERAGE */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.14 }}
        className="rounded-lg bg-white border border-[#E1E7EA] p-5 hover:border-[#4776C7]/40 hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#71818B]">
              Data Coverage
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="font-heading font-bold text-3xl text-[#172B34] tabular-nums leading-none">
                {span.yearCount > 0 ? animatedYears : '—'}
              </span>
              {span.yearCount > 0 && (
                <span className="text-xs font-medium text-[#71818B]">
                  year{span.yearCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
          </div>
          <div className="w-9 h-9 rounded-md bg-[#EEF3FB] text-[#4776C7] flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
        </div>
        <div className="space-y-1.5 pt-2 border-t border-[#F0F4F6]">
          <div className="flex w-full h-1.5 rounded-full overflow-hidden gap-0.5 bg-[#EEF2F3]">
            {yearSegments.length > 0 ? (
              yearSegments.map((seg) => (
                <div
                  key={seg.year}
                  title={`${seg.year}: ${seg.count} record${seg.count === 1 ? '' : 's'}`}
                  style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                />
              ))
            ) : (
              <div className="w-full h-full bg-[#DCE4E7]" />
            )}
          </div>
          <div className="text-[11px] font-mono text-[#71818B] truncate">{span.label}</div>
        </div>
      </motion.div>

      {/* CARD 4: DATA COMPLETENESS */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="rounded-lg bg-white border border-[#E1E7EA] p-5 hover:border-[#0B716D]/35 hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#71818B]">
              Data Completeness
            </div>
            <div className="mt-1.5 font-heading font-bold text-3xl text-[#172B34] tabular-nums leading-none">
              {Number.isInteger(quality.completenessPercent)
                ? `${Math.round(animatedCompleteness)}%`
                : `${animatedCompleteness.toFixed(1)}%`}
            </div>
          </div>
          <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90" aria-hidden="true">
              <circle cx="20" cy="20" r={ringR} fill="none" stroke="#EEF2F3" strokeWidth="4" />
              <circle
                cx="20"
                cy="20"
                r={ringR}
                fill="none"
                stroke="#0B716D"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-700"
              />
            </svg>
            <ShieldCheck className="w-3.5 h-3.5 text-[#0B716D] absolute" />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[#F0F4F6] text-[11px]">
          <span className="text-[#71818B]">
            Missing:{' '}
            <strong className="font-mono text-[#172B34] tabular-nums">{quality.missing}</strong>
          </span>
          <span
            className={`px-2 py-0.5 rounded font-mono text-[10px] font-medium ${
              qualityLabel === 'All valid'
                ? 'bg-[#DDF4EE] text-[#075451]'
                : qualityLabel === 'Good quality'
                  ? 'bg-[#FEF6E6] text-[#9A6A16]'
                  : 'bg-[#FBECEC] text-[#A83B3B]'
            }`}
          >
            {qualityLabel}
          </span>
        </div>
      </motion.div>
    </div>
  );
};
