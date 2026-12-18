import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from 'recharts';
import { DemoRecord } from '../../types';
import { computeLengthStats } from './analysisUtils';

interface RecordLengthDistributionProps {
  records: DemoRecord[];
}

export const RecordLengthDistribution: React.FC<RecordLengthDistributionProps> = ({ records }) => {
  const [view, setView] = useState<'histogram' | 'boxplot'>('histogram');
  const stats = useMemo(() => computeLengthStats(records), [records]);

  // Identify closest bin label for average reference line when histogram has multiple bins
  const avgBinLabel = useMemo(() => {
    if (!stats || stats.bins.length === 0) return null;
    const hit = stats.bins.find((b) => stats.mean >= b.start && stats.mean <= b.end);
    return hit?.range ?? null;
  }, [stats]);

  const boxPlotSVG = () => {
    if (!stats) return null;
    const W = 540;
    const H = 190;
    const padL = 44;
    const padR = 44;
    const span = Math.max(1, stats.max - stats.min);
    const toX = (v: number) => padL + ((v - stats.min) / span) * (W - padL - padR);
    const cy = 92;

    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[215px] block" role="img" aria-label="Box plot of record lengths">
          {/* Baseline grid */}
          <line x1={padL} y1={142} x2={W - padR} y2={142} stroke="#E1E7EA" strokeWidth={1.2} />
          {[stats.min, stats.q1, stats.median, stats.q3, stats.max].map((val, idx) => {
            const x = stats.min === stats.max ? W / 2 : toX(val);
            return (
              <g key={`${val}-${idx}`}>
                <line x1={x} y1={138} x2={x} y2={146} stroke="#9AAAB0" strokeWidth={1} />
                {idx === 0 || idx === 4 || idx === 2 ? (
                  <text
                    x={x}
                    y={164}
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#71818B"
                    textAnchor="middle"
                  >
                    {val}
                  </text>
                ) : null}
              </g>
            );
          })}

          {stats.min === stats.max ? (
            <g>
              <line x1={W / 2} y1={cy - 28} x2={W / 2} y2={cy + 28} stroke="#0B716D" strokeWidth={4} strokeLinecap="round" />
              <text x={W / 2} y={cy - 40} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#172B34" textAnchor="middle">
                All {stats.count} records have identical length: {stats.min}
              </text>
            </g>
          ) : (
            <g>
              {/* Whisker line */}
              <line x1={toX(stats.min)} y1={cy} x2={toX(stats.max)} y2={cy} stroke="#4776C7" strokeWidth={2} strokeDasharray="4 3" />
              {/* Whisker caps */}
              <line x1={toX(stats.min)} y1={cy - 16} x2={toX(stats.min)} y2={cy + 16} stroke="#4776C7" strokeWidth={2.5} strokeLinecap="round" />
              <line x1={toX(stats.max)} y1={cy - 16} x2={toX(stats.max)} y2={cy + 16} stroke="#4776C7" strokeWidth={2.5} strokeLinecap="round" />

              {/* IQR Box */}
              <rect
                x={toX(stats.q1)}
                y={cy - 28}
                width={Math.max(4, toX(stats.q3) - toX(stats.q1))}
                height={56}
                rx={4}
                fill="#DDF4EE"
                stroke="#0B716D"
                strokeWidth={2}
              />

              {/* Median line */}
              <line
                x1={toX(stats.median)}
                y1={cy - 28}
                x2={toX(stats.median)}
                y2={cy + 28}
                stroke="#075451"
                strokeWidth={3}
              />

              {/* Mean diamond marker */}
              <polygon
                points={`${toX(stats.mean)},${cy - 8} ${toX(stats.mean) + 7},${cy} ${toX(stats.mean)},${cy + 8} ${toX(stats.mean) - 7},${cy}`}
                fill="#D89A38"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />

              {/* Top labels */}
              <text x={toX(stats.q1)} y={cy - 36} fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#71818B" textAnchor="middle">
                Q1 {stats.q1}
              </text>
              <text x={toX(stats.q3)} y={cy - 36} fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#71818B" textAnchor="middle">
                Q3 {stats.q3}
              </text>
              <text x={toX(stats.median)} y={cy + 44} fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#075451" textAnchor="middle" fontWeight="600">
                Med {stats.median}
              </text>
            </g>
          )}
        </svg>
        <div className="flex flex-wrap items-center justify-center gap-5 text-[10px] font-mono text-[#71818B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-sm bg-[#DDF4EE] border border-[#0B716D]" /> IQR (Q1–Q3)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#075451]" /> Median
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 bg-[#D89A38] inline-block" /> Mean ({stats.mean})
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      id="section-lengths"
      className="rounded-lg bg-white border border-[#E1E7EA] p-5 flex flex-col gap-4 scroll-mt-20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading font-semibold text-base text-[#172B34]">
            Record Length Distribution
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Distribution of lengths across the synthetic demonstration records.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[#E1E7EA] bg-[#F5F7F8] p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setView('histogram')}
            className={`px-2.5 py-1 rounded transition-colors ${
              view === 'histogram' ? 'bg-white text-[#075451] shadow-sm font-semibold' : 'text-[#71818B]'
            }`}
          >
            Histogram
          </button>
          <button
            type="button"
            onClick={() => setView('boxplot')}
            className={`px-2.5 py-1 rounded transition-colors ${
              view === 'boxplot' ? 'bg-white text-[#075451] shadow-sm font-semibold' : 'text-[#71818B]'
            }`}
          >
            Box plot
          </button>
        </div>
      </div>

      {/* Descriptive Stats Strip */}
      {stats ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Minimum', value: stats.min },
            { label: 'Maximum', value: stats.max },
            { label: 'Average', value: stats.mean },
            { label: 'Median', value: stats.median },
          ].map((item) => (
            <div
              key={item.label}
              className="px-3 py-2 rounded-md bg-[#F5F7F8] border border-[#E1E7EA]"
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-[#71818B]">
                {item.label}
              </div>
              <div className="mt-0.5 font-mono font-semibold text-sm text-[#172B34] tabular-nums">
                {item.value.toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {!stats ? (
        <div className="h-52 flex items-center justify-center text-xs text-[#71818B] bg-[#F8FAFB] rounded-md border border-dashed border-[#E1E7EA]">
          No numeric length values available in the displayed records.
        </div>
      ) : view === 'histogram' ? (
        <div className="h-[225px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.bins} margin={{ top: 14, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF0" vertical={false} />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 11, fill: '#71818B' }}
                tickLine={false}
                axisLine={{ stroke: '#E1E7EA' }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#71818B' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(11, 113, 109, 0.06)' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const b = payload[0].payload as { range: string; count: number };
                  return (
                    <div className="rounded-md bg-white border border-[#E1E7EA] shadow-lg px-3 py-2 text-xs">
                      <div className="font-mono font-semibold text-[#172B34]">Length {b.range}</div>
                      <div className="text-[#71818B] mt-0.5 font-mono">
                        Count: <strong className="text-[#0B716D]">{b.count}</strong>
                      </div>
                    </div>
                  );
                }}
              />
              {avgBinLabel && (
                <ReferenceLine
                  x={avgBinLabel}
                  stroke="#075451"
                  strokeDasharray="4 3"
                  strokeWidth={1.5}
                  label={{
                    value: `Avg ${stats.mean}`,
                    position: 'top',
                    fontSize: 10,
                    fill: '#075451',
                  }}
                />
              )}
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={54}>
                {stats.bins.map((_, i) => (
                  <Cell key={`h-${i}`} fill={i % 2 === 0 ? '#0B716D' : '#4776C7'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        boxPlotSVG()
      )}
    </div>
  );
};
