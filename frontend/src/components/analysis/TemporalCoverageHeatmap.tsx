import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { DemoRecord } from '../../types';
import { MONTH_FULL, MONTH_SHORT } from './analysisUtils';

interface CellData {
  year: number;
  month: number; // 1..12
  count: number;
  validCount: number;
  fileCount: number;
}

interface TemporalCoverageHeatmapProps {
  records: DemoRecord[];
  selectedYear: string;
  selectedMonth: number | null;
  onSelectYearMonth: (year: string, month: number) => void;
  onClearMonthFilter: () => void;
}

const SCALE_COLORS = ['#EEF2F3', '#CDEDE6', '#83D3C4', '#2DAA99', '#08736C'];

function getColor(count: number, minPos: number, maxPos: number): string {
  if (count === 0) return SCALE_COLORS[0];
  // Never fabricate visual differences when all non-zero months have equal counts
  if (minPos === maxPos) return SCALE_COLORS[3];
  const ratio = (count - minPos) / (maxPos - minPos);
  if (ratio <= 0.25) return SCALE_COLORS[1];
  if (ratio <= 0.5) return SCALE_COLORS[2];
  if (ratio <= 0.75) return SCALE_COLORS[3];
  return SCALE_COLORS[4];
}

export const TemporalCoverageHeatmap: React.FC<TemporalCoverageHeatmapProps> = ({
  records,
  selectedYear,
  selectedMonth,
  onSelectYearMonth,
  onClearMonthFilter,
}) => {
  const [hovered, setHovered] = useState<CellData | null>(null);

  const { years, grid, minPos, maxPos, representedMonths, totalMonths } = useMemo(() => {
    const yearSet = new Set<number>();
    const map = new Map<string, { count: number; validCount: number; files: Set<string> }>();

    for (const r of records) {
      if (r.collection_year === null) continue;
      yearSet.add(r.collection_year);
      if (r.collection_month && r.collection_month >= 1 && r.collection_month <= 12) {
        const k = `${r.collection_year}-${r.collection_month}`;
        const cur = map.get(k) ?? { count: 0, validCount: 0, files: new Set<string>() };
        cur.count += 1;
        if (r.quality_flag === 'valid') cur.validCount += 1;
        cur.files.add(r.source_file);
        map.set(k, cur);
      }
    }

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    const cells: CellData[][] = [];
    const posCounts: number[] = [];
    let represented = 0;

    for (const y of sortedYears) {
      const row: CellData[] = [];
      for (let m = 1; m <= 12; m++) {
        const entry = map.get(`${y}-${m}`);
        const count = entry?.count ?? 0;
        if (count > 0) {
          posCounts.push(count);
          represented += 1;
        }
        row.push({
          year: y,
          month: m,
          count,
          validCount: entry?.validCount ?? 0,
          fileCount: entry?.files.size ?? 0,
        });
      }
      cells.push(row);
    }

    return {
      years: sortedYears,
      grid: cells,
      minPos: posCounts.length > 0 ? Math.min(...posCounts) : 0,
      maxPos: posCounts.length > 0 ? Math.max(...posCounts) : 0,
      representedMonths: represented,
      totalMonths: sortedYears.length * 12,
    };
  }, [records]);

  const hasMonthlyMetadata = records.some(
    (r) => r.collection_year !== null && r.collection_month !== null && r.collection_month !== undefined,
  );

  return (
    <div
      id="section-heatmap"
      className="rounded-lg bg-white border border-[#E1E7EA] p-5 space-y-4 scroll-mt-20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading font-semibold text-base text-[#172B34]">
            Temporal Data Coverage
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Monthly availability of records across the selected years. Click any cell to filter the preview below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {years.length > 0 && hasMonthlyMetadata && (
            <span className="px-2.5 py-1 rounded-md bg-[#F5F7F8] border border-[#E1E7EA] font-mono text-[11px] text-[#172B34] tabular-nums">
              {representedMonths} of {totalMonths} months represented
            </span>
          )}
          {selectedMonth !== null && (
            <button
              type="button"
              onClick={onClearMonthFilter}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#DDF4EE] text-[#075451] font-mono text-[11px] font-medium hover:bg-[#c8ede3] transition-colors"
            >
              {MONTH_SHORT[selectedMonth - 1]}
              {selectedYear !== 'all' ? ` ${selectedYear}` : ''}
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {!hasMonthlyMetadata || years.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#71818B] bg-[#F8FAFB] rounded-md border border-dashed border-[#E1E7EA]">
          Monthly metadata is unavailable for the displayed records. Records without explicit month
          values are never assigned arbitrary dates.
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[640px] space-y-2">
            {/* Month labels header */}
            <div className="grid grid-cols-[56px_repeat(12,minmax(0,1fr))] gap-1.5 items-center">
              <div />
              {MONTH_SHORT.map((m) => (
                <div
                  key={m}
                  className="text-center text-[10px] font-mono uppercase text-[#71818B]"
                >
                  {m}
                </div>
              ))}
            </div>

            {/* Year rows */}
            {grid.map((row, rIdx) => (
              <div
                key={years[rIdx]}
                className="grid grid-cols-[56px_repeat(12,minmax(0,1fr))] gap-1.5 items-center"
              >
                <div className="text-xs font-mono font-semibold text-[#172B34] tabular-nums pr-2 text-right">
                  {years[rIdx]}
                </div>
                {row.map((cell, cIdx) => {
                  const isActive =
                    selectedMonth === cell.month &&
                    (selectedYear === 'all' || selectedYear === String(cell.year));
                  const bg = getColor(cell.count, minPos, maxPos);
                  return (
                    <motion.button
                      key={`${cell.year}-${cell.month}`}
                      type="button"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        duration: 0.22,
                        delay: Math.min(0.45, (rIdx * 12 + cIdx) * 0.014),
                      }}
                      onMouseEnter={() => setHovered(cell)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered(cell)}
                      onBlur={() => setHovered(null)}
                      onClick={() => {
                        if (isActive) onClearMonthFilter();
                        else onSelectYearMonth(String(cell.year), cell.month);
                      }}
                      aria-label={`${MONTH_FULL[cell.month - 1]} ${cell.year}: ${cell.count} record${cell.count === 1 ? '' : 's'}`}
                      style={{ backgroundColor: bg }}
                      className={`h-8 rounded-md transition-all duration-150 focus:outline-none ${
                        isActive
                          ? 'ring-2 ring-[#075451] ring-offset-1'
                          : 'hover:ring-1 hover:ring-[#0B716D]'
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer: Dynamic Tooltip Readout + Sequential Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F4F6] text-[11px]">
        <div className="font-mono text-[#71818B] min-h-[18px]">
          {hovered ? (
            <span className="text-[#172B34]">
              <strong>
                {MONTH_FULL[hovered.month - 1]} {hovered.year}
              </strong>{' '}
              · {hovered.count} record{hovered.count === 1 ? '' : 's'} · {hovered.validCount} valid ·{' '}
              {hovered.fileCount} source file{hovered.fileCount === 1 ? '' : 's'}
            </span>
          ) : (
            <span>
              {minPos === maxPos && minPos > 0
                ? `Uniform distribution: ${minPos} record${minPos === 1 ? '' : 's'} per represented month.`
                : 'Hover or tap a cell to inspect monthly details.'}
            </span>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10px] font-mono text-[#71818B]">
          <span>None</span>
          {SCALE_COLORS.map((c, i) => (
            <span
              key={c}
              title={['No records', 'Low', 'Medium', 'High', 'Highest'][i]}
              className="w-3.5 h-3.5 rounded-sm border border-black/5"
              style={{ backgroundColor: c }}
            />
          ))}
          <span>Highest</span>
        </div>
      </div>
    </div>
  );
};
