import React, { useState } from 'react';
import { Maximize2, Minimize2, Presentation, X } from 'lucide-react';

type ConceptId = 'conserved' | 'variable' | 'constraints' | 'uncertainty';

interface ConceptSpec {
  id: ConceptId;
  label: string;
  heading: string;
  description: string;
  highlightCols: number[];
  tone: string;
}

const CONCEPTS: ConceptSpec[] = [
  {
    id: 'conserved',
    label: 'Conserved features',
    heading: 'Shared Across Versions',
    description:
      'In this fictional pattern grid, Groups I, II, and V remain visually consistent across all five teaching illustrations—illustrating what conservation means conceptually.',
    highlightCols: [0, 1, 4],
    tone: '#0B716D',
  },
  {
    id: 'variable',
    label: 'Variable features',
    heading: 'Changing Across Versions',
    description:
      'Groups III and VI display different fictional shades across versions, illustrating how some regions can tolerate visual variation while other regions stay stable.',
    highlightCols: [2, 5],
    tone: '#D89A38',
  },
  {
    id: 'constraints',
    label: 'Functional constraints',
    heading: 'Sensitive to Structural Change',
    description:
      'Group IV illustrates a conceptual boundary where alteration may disrupt core stability or function—teaching why conservation and constraint are often discussed together.',
    highlightCols: [3],
    tone: '#7068BC',
  },
  {
    id: 'uncertainty',
    label: 'Scientific uncertainty',
    heading: 'Beyond Pattern Visualization',
    description:
      'Visual similarity in an illustration cannot establish real-world protection, target rank, or clinical effectiveness. Independent experimental and clinical evidence is always required.',
    highlightCols: [0, 1, 2, 3, 4, 5],
    tone: '#4776C7',
  },
];

const GROUPS = ['Group I', 'Group II', 'Group III', 'Group IV', 'Group V', 'Group VI'];
const VERSIONS = ['Ver A', 'Ver B', 'Ver C', 'Ver D', 'Ver E'];

// Fixed, fictional visual similarity palette (NOT real pathogen conservation scores)
const PATTERN_COLORS: string[][] = [
  ['#0B716D', '#0B716D', '#83D3C4', '#4B6B9B', '#0B716D', '#D89A38'],
  ['#0B716D', '#0B716D', '#D89A38', '#4B6B9B', '#0B716D', '#83D3C4'],
  ['#0B716D', '#0B716D', '#CDEDE6', '#7068BC', '#0B716D', '#E6B96E'],
  ['#0B716D', '#0B716D', '#E6B96E', '#4B6B9B', '#0B716D', '#D89A38'],
  ['#0B716D', '#0B716D', '#83D3C4', '#4B6B9B', '#0B716D', '#CDEDE6'],
];

const PATTERN_NOTES = [
  'Shared teaching feature',
  'Shared teaching feature',
  'Variable teaching feature',
  'Constraint illustration',
  'Shared teaching feature',
  'Variable teaching feature',
];

export const ConservationHeatmap: React.FC = () => {
  const [activeConcept, setActiveConcept] = useState<ConceptId>('conserved');
  const [fullscreen, setFullscreen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ ver: string; group: string; note: string } | null>(null);

  const spec = CONCEPTS.find((c) => c.id === activeConcept) ?? CONCEPTS[0];

  const inner = (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className={`font-heading font-bold text-[#172B34] ${presentationMode ? 'text-2xl' : 'text-lg'}`}>
            Conservation and Variation
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Fixed fictional demonstration grid communicating shared vs changing features. Zero real conservation scores computed.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPresentationMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium ${
              presentationMode
                ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]'
                : 'border-[#E1E7EA] bg-white text-[#71818B] hover:text-[#172B34]'
            }`}
          >
            <Presentation className="w-3.5 h-3.5" />
            Present
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Expand heatmap'}
            className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#71818B] hover:text-[#172B34]"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 4 Selectable Concept Tabs */}
      <div className="flex flex-wrap gap-2">
        {CONCEPTS.map((c) => {
          const active = c.id === activeConcept;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveConcept(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'text-white border-transparent'
                  : 'bg-[#F5F7F8] border-[#E1E7EA] text-[#4B5D67] hover:border-[#0B716D]/50'
              }`}
              style={active ? { backgroundColor: c.tone } : undefined}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Concept Explanation Banner */}
      <div
        className="px-4 py-3 rounded-lg bg-[#F5F7F8] border border-[#E1E7EA] border-l-[3px]"
        style={{ borderLeftColor: spec.tone }}
      >
        <div className="text-xs font-heading font-semibold text-[#172B34]">{spec.heading}</div>
        <p className="text-xs text-[#4B5D67] mt-0.5 leading-relaxed">{spec.description}</p>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[540px] space-y-2">
          <div className="grid grid-cols-[72px_repeat(6,minmax(0,1fr))] gap-2 text-center text-[10px] font-mono uppercase text-[#71818B]">
            <div />
            {GROUPS.map((g, ci) => (
              <div
                key={g}
                className={spec.highlightCols.includes(ci) ? 'text-[#172B34] font-semibold' : 'opacity-50'}
              >
                {g}
              </div>
            ))}
          </div>

          {VERSIONS.map((ver, ri) => (
            <div
              key={ver}
              className="grid grid-cols-[72px_repeat(6,minmax(0,1fr))] gap-2 items-center"
            >
              <span className="text-xs font-mono font-semibold text-[#172B34] text-right pr-2">
                {ver}
              </span>
              {GROUPS.map((g, ci) => {
                const isLit = spec.highlightCols.includes(ci);
                return (
                  <button
                    key={`${ver}-${g}`}
                    type="button"
                    onMouseEnter={() => setHoverInfo({ ver, group: g, note: PATTERN_NOTES[ci] })}
                    onMouseLeave={() => setHoverInfo(null)}
                    onFocus={() => setHoverInfo({ ver, group: g, note: PATTERN_NOTES[ci] })}
                    onBlur={() => setHoverInfo(null)}
                    style={{ backgroundColor: PATTERN_COLORS[ri][ci] }}
                    aria-label={`${ver}, ${g}: ${PATTERN_NOTES[ci]}`}
                    className={`${presentationMode ? 'h-12' : 'h-9'} rounded-md transition-all duration-200 ${
                      isLit
                        ? 'opacity-100 ring-1 ring-black/10 hover:scale-[1.03]'
                        : 'opacity-20'
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Footer Tooltip + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F4F6] text-[11px]">
        <div className="font-mono text-[#71818B]">
          {hoverInfo ? (
            <span className="text-[#172B34]">
              <strong>
                {hoverInfo.ver} · {hoverInfo.group}
              </strong>{' '}
              — {hoverInfo.note}
            </span>
          ) : (
            'Hover over cells to read educational concept labels.'
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#71818B]">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-[#0B716D]" /> Conserved
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-[#D89A38]" /> Variable
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-[#7068BC]" /> Constraint concept
          </span>
        </div>
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center overflow-y-auto">
        <div className="w-full max-w-5xl bg-white rounded-xl border border-[#E1E7EA] p-6 shadow-2xl relative">
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            className="absolute top-4 right-4 p-1.5 text-[#71818B] hover:text-[#172B34]"
            aria-label="Close fullscreen heatmap"
          >
            <X className="w-4 h-4" />
          </button>
          {inner}
        </div>
      </div>
    );
  }

  return (
    <section
      id="ga-conservation"
      className="rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 scroll-mt-20"
    >
      {inner}
    </section>
  );
};
