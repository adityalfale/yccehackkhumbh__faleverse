import React, { useMemo, useRef, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Brush,
} from 'recharts';
import { Maximize2, Minimize2, Download, RotateCcw, X } from 'lucide-react';
import { DemoRecord } from '../../types';
import { MONTH_FULL, MONTH_SHORT, getRecordYearMonthKey } from './analysisUtils';

type GraphMode = 'cumulative' | 'monthly' | 'yearly';
type RangeMode = 'all' | 'last_year' | 'custom';

interface TimelinePoint {
  key: string;
  label: string;
  fullLabel: string;
  periodCount: number;
  cumulative: number;
}

interface RecordsTimelineProps {
  records: DemoRecord[];
  customStart: string;
  customEnd: string;
  onCustomRangeChange: (start: string, end: string) => void;
}

export const RecordsTimeline: React.FC<RecordsTimelineProps> = ({
  records,
  customStart,
  customEnd,
  onCustomRangeChange,
}) => {
  const [mode, setMode] = useState<GraphMode>('cumulative');
  const [rangeMode, setRangeMode] = useState<RangeMode>('all');
  const [expanded, setExpanded] = useState(false);
  const [brushKey, setBrushKey] = useState(0);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const availableYears = useMemo(
    () =>
      Array.from(
        new Set(records.map((r) => r.collection_year).filter((y): y is number => y !== null)),
      ).sort((a, b) => a - b),
    [records],
  );

  const hasMonthlyData = useMemo(
    () => records.some((r) => getRecordYearMonthKey(r) !== null),
    [records],
  );

  // Scoped records based on local time filter ('all' vs 'last_year' vs 'custom')
  const scopedRecords = useMemo(() => {
    if (rangeMode === 'last_year' && availableYears.length > 0) {
      const last = availableYears[availableYears.length - 1];
      return records.filter((r) => r.collection_year === last);
    }
    if (rangeMode === 'custom' && (customStart || customEnd)) {
      return records.filter((r) => {
        const ym = getRecordYearMonthKey(r);
        if (!ym) return false;
        if (customStart && ym < customStart) return false;
        if (customEnd && ym > customEnd) return false;
        return true;
      });
    }
    return records;
  }, [records, rangeMode, availableYears, customStart, customEnd]);

  const series: TimelinePoint[] = useMemo(() => {
    const counts = new Map<string, number>();

    if (mode === 'yearly' || !hasMonthlyData) {
      for (const r of scopedRecords) {
        if (r.collection_year === null) continue;
        const k = String(r.collection_year);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      const keys = Array.from(counts.keys()).sort();
      let running = 0;
      return keys.map((k) => {
        const c = counts.get(k) ?? 0;
        running += c;
        return {
          key: k,
          label: k,
          fullLabel: `Year ${k}`,
          periodCount: c,
          cumulative: running,
        };
      });
    }

    // Monthly / Cumulative over continuous chronological months within span
    const ymKeys: string[] = [];
    for (const r of scopedRecords) {
      const ym = getRecordYearMonthKey(r);
      if (!ym) continue;
      counts.set(ym, (counts.get(ym) ?? 0) + 1);
      ymKeys.push(ym);
    }
    if (ymKeys.length === 0) return [];
    ymKeys.sort();
    const [sy, sm] = ymKeys[0].split('-').map(Number);
    const [ey, em] = ymKeys[ymKeys.length - 1].split('-').map(Number);

    const out: TimelinePoint[] = [];
    let y = sy;
    let m = sm;
    let running = 0;
    let guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard < 240) {
      const k = `${y}-${String(m).padStart(2, '0')}`;
      const c = counts.get(k) ?? 0;
      running += c;
      out.push({
        key: k,
        label: `${MONTH_SHORT[m - 1]} ${String(y).slice(2)}`,
        fullLabel: `${MONTH_FULL[m - 1]} ${y}`,
        periodCount: c,
        cumulative: running,
      });
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
      guard++;
    }
    return out;
  }, [scopedRecords, mode, hasMonthlyData]);

  const dataKey = mode === 'cumulative' ? 'cumulative' : 'periodCount';

  const handleDownloadPNG = () => {
    const svg = chartContainerRef.current?.querySelector('svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = (img.width || 820) * scale;
      canvas.height = (img.height || 320) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const link = document.createElement('a');
        link.download = `bioscope_records_${mode}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const renderChartBody = (heightPx: number) => {
    if (series.length === 0) {
      return (
        <div
          style={{ height: heightPx }}
          className="flex flex-col items-center justify-center text-center text-xs text-[#71818B] bg-[#F8FAFB] rounded-md border border-dashed border-[#E1E7EA] px-4"
        >
          <p className="font-medium text-[#172B34]">No dated records in selected range</p>
          <p className="mt-1">Adjust date filters or upload records containing historical date metadata.</p>
        </div>
      );
    }

    return (
      <div style={{ height: heightPx }} ref={chartContainerRef}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 10, right: 14, left: -12, bottom: 4 }}>
            <defs>
              <linearGradient id="tealAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#20A69B" stopOpacity={0.28} />
                <stop offset="65%" stopColor="#0B716D" stopOpacity={0.07} />
                <stop offset="100%" stopColor="#0B716D" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#71818B' }}
              tickLine={false}
              axisLine={{ stroke: '#E1E7EA' }}
              minTickGap={22}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: '#71818B' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ stroke: '#0B716D', strokeWidth: 1, strokeDasharray: '4 4' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as TimelinePoint;
                return (
                  <div className="rounded-md bg-white border border-[#E1E7EA] shadow-lg px-3.5 py-2.5 text-xs">
                    <div className="font-heading font-semibold text-[#172B34] mb-1.5">
                      {d.fullLabel}
                    </div>
                    <div className="space-y-1 font-mono text-[11px] tabular-nums">
                      <div className="flex justify-between gap-5">
                        <span className="text-[#71818B]">
                          {mode === 'yearly' || !hasMonthlyData ? 'Records this year:' : 'Records this month:'}
                        </span>
                        <span className="font-semibold text-[#172B34]">{d.periodCount}</span>
                      </div>
                      <div className="flex justify-between gap-5">
                        <span className="text-[#71818B]">Cumulative records:</span>
                        <span className="font-semibold text-[#075451]">{d.cumulative}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke="#075451"
              strokeWidth={2.5}
              fill="url(#tealAreaGrad)"
              activeDot={{ r: 5, fill: '#0B716D', stroke: '#FFFFFF', strokeWidth: 2 }}
              animationDuration={800}
              isAnimationActive
            />
            {series.length > 6 && (
              <Brush
                key={brushKey}
                dataKey="label"
                height={22}
                stroke="#0B716D"
                fill="#F5F7F8"
                travellerWidth={8}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Mode toggle */}
      <div className="inline-flex rounded-md border border-[#E1E7EA] bg-[#F5F7F8] p-0.5 text-[11px] font-medium">
        {(
          [
            { id: 'cumulative', label: 'Cumulative' },
            { id: 'monthly', label: 'Monthly', disabled: !hasMonthlyData },
            { id: 'yearly', label: 'Yearly' },
          ] as { id: GraphMode; label: string; disabled?: boolean }[]
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={m.disabled}
            onClick={() => setMode(m.id)}
            className={`px-2.5 py-1 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              mode === m.id
                ? 'bg-white text-[#075451] shadow-sm font-semibold'
                : 'text-[#71818B] hover:text-[#172B34]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Range filter */}
      <select
        value={rangeMode}
        onChange={(e) => {
          const val = e.target.value as RangeMode;
          setRangeMode(val);
          if (val !== 'custom') onCustomRangeChange('', '');
        }}
        aria-label="Timeline date range"
        className="text-[11px] font-medium px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] focus:outline-none focus:border-[#0B716D]"
      >
        <option value="all">All time</option>
        <option value="last_year" disabled={availableYears.length === 0}>
          Last available year
        </option>
        <option value="custom" disabled={!hasMonthlyData}>
          Custom range
        </option>
      </select>

      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            setBrushKey((k) => k + 1);
            setRangeMode('all');
            onCustomRangeChange('', '');
          }}
          title="Reset zoom"
          aria-label="Reset zoom"
          className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#71818B] hover:text-[#0B716D] hover:border-[#0B716D]/40 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDownloadPNG}
          title="Download chart as PNG"
          aria-label="Download chart as PNG"
          className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#71818B] hover:text-[#0B716D] hover:border-[#0B716D]/40 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Exit fullscreen' : 'Expand chart'}
          aria-label={expanded ? 'Exit fullscreen' : 'Expand chart'}
          className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#71818B] hover:text-[#0B716D] hover:border-[#0B716D]/40 transition-colors"
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div
        id="section-timeline"
        className="rounded-lg bg-white border border-[#E1E7EA] p-5 h-full flex flex-col justify-between gap-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-heading font-semibold text-base text-[#172B34]">
              Records Over Time
            </h3>
            <p className="text-xs text-[#71818B] mt-0.5">
              Explore the distribution of uploaded demonstration records across the selected period.
            </p>
          </div>
          {controls}
        </div>

        {rangeMode === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs bg-[#F5F7F8] border border-[#E1E7EA] rounded-md px-3 py-2">
            <span className="text-[#71818B] font-medium">Custom range:</span>
            <input
              type="month"
              value={customStart}
              onChange={(e) => onCustomRangeChange(e.target.value, customEnd)}
              className="px-2 py-1 rounded border border-[#E1E7EA] bg-white text-xs font-mono"
            />
            <span className="text-[#71818B]">to</span>
            <input
              type="month"
              value={customEnd}
              onChange={(e) => onCustomRangeChange(customStart, e.target.value)}
              className="px-2 py-1 rounded border border-[#E1E7EA] bg-white text-xs font-mono"
            />
          </div>
        )}

        {renderChartBody(275)}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F4F6] text-[11px] text-[#71818B]">
          <div className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-[#075451] rounded-full inline-block" />
            <span>
              {mode === 'cumulative'
                ? 'Cumulative record count'
                : mode === 'yearly' || !hasMonthlyData
                  ? 'Annual record count'
                  : 'Monthly record count'}
            </span>
          </div>
          <span className="font-mono">Drag brush below graph to zoom</span>
        </div>
      </div>

      {/* Fullscreen Modal */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center">
          <div className="w-full max-w-6xl bg-white rounded-xl border border-[#E1E7EA] shadow-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-lg text-[#172B34]">
                  Records Over Time
                </h3>
                <p className="text-xs text-[#71818B]">
                  Cumulative and periodic record counts from active filters.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {controls}
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="p-1.5 rounded-md text-[#71818B] hover:text-[#172B34]"
                  aria-label="Close fullscreen chart"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {renderChartBody(460)}
          </div>
        </div>
      )}
    </>
  );
};
