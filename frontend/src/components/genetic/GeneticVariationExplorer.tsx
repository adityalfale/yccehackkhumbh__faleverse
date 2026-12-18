import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';

type FeatureKind = 'shared' | 'changed' | 'context';

interface FeatureCell {
  col: number;
  label: string;
  shape: 'circle' | 'hex' | 'diamond' | 'bar';
  kind: FeatureKind;
  explanation: string;
}

interface IllustrationRow {
  id: string;
  name: string;
  cells: FeatureCell[];
}

const ILLUSTRATIONS: IllustrationRow[] = [
  {
    id: 'A',
    name: 'Illustration A',
    cells: [
      { col: 0, label: 'Pattern Alpha', shape: 'circle', kind: 'shared', explanation: 'Unchanged abstract anchor feature present across all five fictional versions.' },
      { col: 1, label: 'Pattern Beta', shape: 'bar', kind: 'shared', explanation: 'Shared structural connector illustrating a conserved feature.' },
      { col: 2, label: 'Region Gamma', shape: 'diamond', kind: 'shared', explanation: 'Reference version of a flexible surface feature.' },
      { col: 3, label: 'Context Node', shape: 'hex', kind: 'context', explanation: 'Surrounding contextual shape included purely for visual balance.' },
      { col: 4, label: 'Pattern Delta', shape: 'circle', kind: 'shared', explanation: 'Unchanged core teaching token shared identically across A–E.' },
      { col: 5, label: 'Region Epsilon', shape: 'diamond', kind: 'shared', explanation: 'Baseline version of an outer ornamental token.' },
    ],
  },
  {
    id: 'B',
    name: 'Illustration B',
    cells: [
      { col: 0, label: 'Pattern Alpha', shape: 'circle', kind: 'shared', explanation: 'Remains unchanged relative to Illustration A.' },
      { col: 1, label: 'Pattern Beta', shape: 'bar', kind: 'shared', explanation: 'Remains unchanged relative to Illustration A.' },
      { col: 2, label: 'Region Gamma', shape: 'hex', kind: 'changed', explanation: 'Illustrative change: shape shifted from diamond to hexagon in this fictional example.' },
      { col: 3, label: 'Context Node', shape: 'hex', kind: 'context', explanation: 'Contextual visual element.' },
      { col: 4, label: 'Pattern Delta', shape: 'circle', kind: 'shared', explanation: 'Unchanged core teaching token.' },
      { col: 5, label: 'Region Epsilon', shape: 'diamond', kind: 'shared', explanation: 'Unchanged outer token.' },
    ],
  },
  {
    id: 'C',
    name: 'Illustration C',
    cells: [
      { col: 0, label: 'Pattern Alpha', shape: 'circle', kind: 'shared', explanation: 'Remains unchanged across all fictional illustrations.' },
      { col: 1, label: 'Pattern Beta', shape: 'bar', kind: 'shared', explanation: 'Remains unchanged across all fictional illustrations.' },
      { col: 2, label: 'Region Gamma', shape: 'diamond', kind: 'shared', explanation: 'Matches the baseline reference shape.' },
      { col: 3, label: 'Context Node', shape: 'hex', kind: 'context', explanation: 'Contextual visual element.' },
      { col: 4, label: 'Pattern Delta', shape: 'circle', kind: 'shared', explanation: 'Unchanged core teaching token.' },
      { col: 5, label: 'Region Epsilon', shape: 'circle', kind: 'changed', explanation: 'Illustrative change: altered outer token demonstrating independent variation.' },
    ],
  },
  {
    id: 'D',
    name: 'Illustration D',
    cells: [
      { col: 0, label: 'Pattern Alpha', shape: 'circle', kind: 'shared', explanation: 'Unchanged anchor feature.' },
      { col: 1, label: 'Pattern Beta', shape: 'bar', kind: 'shared', explanation: 'Unchanged structural connector.' },
      { col: 2, label: 'Region Gamma', shape: 'bar', kind: 'changed', explanation: 'Illustrative change: distinct shape variation compared to Illustration A and B.' },
      { col: 3, label: 'Context Node', shape: 'hex', kind: 'context', explanation: 'Contextual visual element.' },
      { col: 4, label: 'Pattern Delta', shape: 'circle', kind: 'shared', explanation: 'Unchanged core teaching token.' },
      { col: 5, label: 'Region Epsilon', shape: 'hex', kind: 'changed', explanation: 'Illustrative change: second outer variation illustrating multiple changes in one version.' },
    ],
  },
  {
    id: 'E',
    name: 'Illustration E',
    cells: [
      { col: 0, label: 'Pattern Alpha', shape: 'circle', kind: 'shared', explanation: 'Unchanged anchor feature.' },
      { col: 1, label: 'Pattern Beta', shape: 'bar', kind: 'shared', explanation: 'Unchanged structural connector.' },
      { col: 2, label: 'Region Gamma', shape: 'diamond', kind: 'shared', explanation: 'Matches reference Illustration A.' },
      { col: 3, label: 'Context Node', shape: 'hex', kind: 'context', explanation: 'Contextual visual element.' },
      { col: 4, label: 'Pattern Delta', shape: 'circle', kind: 'shared', explanation: 'Unchanged core teaching token.' },
      { col: 5, label: 'Region Epsilon', shape: 'diamond', kind: 'shared', explanation: 'Matches reference Illustration A.' },
    ],
  },
];

function ShapeGlyph({ shape, color }: { shape: FeatureCell['shape']; color: string }) {
  if (shape === 'circle') {
    return (
      <svg viewBox="0 0 28 28" className="w-6 h-6">
        <circle cx="14" cy="14" r="9" fill={color} />
      </svg>
    );
  }
  if (shape === 'diamond') {
    return (
      <svg viewBox="0 0 28 28" className="w-6 h-6">
        <polygon points="14,3 25,14 14,25 3,14" fill={color} />
      </svg>
    );
  }
  if (shape === 'hex') {
    return (
      <svg viewBox="0 0 28 28" className="w-6 h-6">
        <polygon points="14,3 24,8.5 24,19.5 14,25 4,19.5 4,8.5" fill={color} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6">
      <rect x="4" y="9" width="20" height="10" rx="3" fill={color} />
    </svg>
  );
}

export const GeneticVariationExplorer: React.FC = () => {
  const [selected, setSelected] = useState<{ row: IllustrationRow; cell: FeatureCell } | null>(null);

  return (
    <section
      id="ga-variation"
      className="rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 space-y-5 scroll-mt-20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">
            Understanding Genetic Variation
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5 max-w-2xl">
            Explore how different versions of a fictional molecular model can contain both shared and
            changing features. Select any shape to inspect its educational explanation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-[#F5F7F8] hover:border-[#0B716D]/50 text-xs font-medium text-[#172B34]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Feature Grid */}
        <div className="lg:col-span-8 overflow-x-auto pb-1">
          <div className="min-w-[500px] space-y-2">
            {ILLUSTRATIONS.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[120px_repeat(6,minmax(0,1fr))] gap-2 items-center"
              >
                <span className="font-mono text-xs font-semibold text-[#172B34]">{row.name}</span>
                {row.cells.map((cell) => {
                  const isSel = selected?.row.id === row.id && selected.cell.col === cell.col;
                  const bg = isSel
                    ? 'bg-[#EEF3FB] border-[#4776C7] ring-2 ring-[#4776C7]/25'
                    : cell.kind === 'changed'
                      ? 'bg-[#FEF6E6] border-[#F0DCAB] hover:border-[#D89A38]'
                      : cell.kind === 'context'
                        ? 'bg-[#F5F7F8] border-[#E1E7EA] hover:border-[#94A3B8]'
                        : 'bg-[#F0FAF7] border-[#CBE6DE] hover:border-[#0B716D]';
                  const glyphColor = isSel
                    ? '#4776C7'
                    : cell.kind === 'changed'
                      ? '#D89A38'
                      : cell.kind === 'context'
                        ? '#94A3B8'
                        : '#0B716D';
                  return (
                    <button
                      key={`${row.id}-${cell.col}`}
                      type="button"
                      onClick={() => setSelected({ row, cell })}
                      title={`${row.name} · ${cell.label} (${cell.kind})`}
                      aria-label={`${row.name}, ${cell.label}, ${cell.kind}`}
                      className={`h-12 rounded-md border flex items-center justify-center transition-all duration-150 ${bg}`}
                    >
                      <ShapeGlyph shape={cell.shape} color={glyphColor} />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Detail Callout Panel */}
        <div className="lg:col-span-4 rounded-lg bg-[#F5F7F8] border border-[#E1E7EA] p-4 min-h-[210px] flex flex-col justify-between gap-3">
          {selected ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#4776C7] font-semibold">
                    {selected.row.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold ${
                      selected.cell.kind === 'changed'
                        ? 'bg-[#FEF6E6] text-[#9A6A16]'
                        : selected.cell.kind === 'context'
                          ? 'bg-[#E8ECEF] text-[#5B6B73]'
                          : 'bg-[#DDF4EE] text-[#075451]'
                    }`}
                  >
                    {selected.cell.kind === 'changed'
                      ? 'Different'
                      : selected.cell.kind === 'context'
                        ? 'Contextual'
                        : 'Unchanged'}
                  </span>
                </div>
                <h4 className="font-heading font-bold text-sm text-[#172B34]">
                  {selected.cell.label}
                </h4>
                <p className="text-xs text-[#4B5D67] leading-relaxed">
                  {selected.cell.explanation}
                </p>
              </div>
              <div className="text-[10px] font-mono text-[#71818B] pt-2 border-t border-[#E1E7EA]">
                Shape: {selected.cell.shape} · Abstract teaching token
              </div>
            </>
          ) : (
            <div className="my-auto text-center space-y-1.5 text-xs text-[#71818B]">
              <p className="font-heading font-semibold text-[#172B34]">Select a visual feature</p>
              <p>
                Click any teal, amber, or gray shape to see whether it stays unchanged or varies
                across the fictional illustrations.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Legend & Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0F4F6] text-[11px]">
        <div className="flex flex-wrap items-center gap-4 font-mono text-[#4B5D67]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0B716D]" />
            Shared feature
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D89A38]" />
            Changed feature
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4776C7]" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" />
            Contextual
          </span>
        </div>
        <span className="text-[#71818B] font-mono text-[10.5px]">
          Fictional teaching example. Independent of uploaded biological data.
        </span>
      </div>
    </section>
  );
};
