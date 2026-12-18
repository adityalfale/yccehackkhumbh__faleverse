import React, { useMemo } from 'react';
import { FileCode2, FileJson, FileSpreadsheet } from 'lucide-react';
import { DemoRecord, UploadedFileItem } from '../../types';
import { inferFileType } from './analysisUtils';

interface SourceDistributionProps {
  records: DemoRecord[];
  files: UploadedFileItem[];
}

const FORMAT_META: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  FASTA: {
    color: '#0B716D',
    bg: '#DDF4EE',
    icon: <FileCode2 className="w-3.5 h-3.5 text-[#075451]" />,
  },
  JSON: {
    color: '#4776C7',
    bg: '#EEF3FB',
    icon: <FileJson className="w-3.5 h-3.5 text-[#4776C7]" />,
  },
  CSV: {
    color: '#7068BC',
    bg: '#F1EFFB',
    icon: <FileSpreadsheet className="w-3.5 h-3.5 text-[#7068BC]" />,
  },
  OTHER: {
    color: '#71818B',
    bg: '#F0F4F6',
    icon: <FileCode2 className="w-3.5 h-3.5 text-[#71818B]" />,
  },
};

export const SourceDistribution: React.FC<SourceDistributionProps> = ({ records, files }) => {
  const distribution = useMemo(() => {
    const byType = new Map<string, { count: number; fileNames: Set<string> }>();
    for (const r of records) {
      const t = inferFileType(r, files);
      const cur = byType.get(t) ?? { count: 0, fileNames: new Set<string>() };
      cur.count += 1;
      cur.fileNames.add(r.source_file);
      byType.set(t, cur);
    }
    const total = records.length || 1;
    return Array.from(byType.entries())
      .map(([format, d]) => ({
        format,
        count: d.count,
        fileCount: d.fileNames.size,
        pct: Math.round((d.count / total) * 1000) / 10,
      }))
      .sort((a, b) => b.count - a.count);
  }, [records, files]);

  return (
    <div
      id="section-sources"
      className="rounded-lg bg-white border border-[#E1E7EA] p-5 space-y-4 scroll-mt-20"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-heading font-semibold text-base text-[#172B34]">
            Source Distribution
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            {distribution.length === 1
              ? 'Single source format represented in the active dataset.'
              : 'Breakdown by uploaded demonstration file format.'}
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[#F5F7F8] border border-[#E1E7EA] text-[#71818B]">
          {distribution.length} format{distribution.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Combined segmented bar */}
      {distribution.length > 0 && (
        <div className="w-full h-2.5 rounded-full bg-[#EEF2F3] overflow-hidden flex gap-0.5">
          {distribution.map((item) => {
            const meta = FORMAT_META[item.format] ?? FORMAT_META.OTHER;
            return (
              <div
                key={item.format}
                style={{ width: `${item.pct}%`, backgroundColor: meta.color }}
                className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-500"
                title={`${item.format}: ${item.count} records (${item.pct}%)`}
              />
            );
          })}
        </div>
      )}

      {/* Compact per-format rows */}
      <div className="space-y-3">
        {distribution.map((item) => {
          const meta = FORMAT_META[item.format] ?? FORMAT_META.OTHER;
          return (
            <div key={item.format} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#172B34]">
                  <span
                    className="w-6 h-6 rounded flex items-center justify-center shrink-0"
                    style={{ backgroundColor: meta.bg }}
                  >
                    {meta.icon}
                  </span>
                  <span className="font-mono font-semibold">{item.format}</span>
                  <span className="text-[11px] text-[#71818B]">
                    · {item.fileCount} file{item.fileCount === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="font-mono text-[#172B34] tabular-nums">
                  <strong>{item.count}</strong>{' '}
                  <span className="text-[#71818B]">({item.pct}%)</span>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#EEF2F3] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${item.pct}%`, backgroundColor: meta.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
