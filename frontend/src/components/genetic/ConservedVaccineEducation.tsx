import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ArrowRight, ExternalLink } from 'lucide-react';
import { WHO_FACT_SHEET } from '../../data/nipahData';

interface StageNode {
  id: string;
  label: string;
  definition: string;
  significance: string;
  limitation: string;
  color: string;
}

const STAGES: StageNode[] = [
  {
    id: 'variation',
    label: 'Genetic Variation',
    definition: 'Differences that appear when genetic information is copied across generations.',
    significance: 'Helps scientists understand how biological populations diversify over time.',
    limitation: 'Observation of variation alone does not predict disease severity or clinical risk.',
    color: '#D89A38',
  },
  {
    id: 'conservation',
    label: 'Conservation',
    definition: 'Features that remain similar across multiple versions because alterations may disrupt core roles.',
    significance: 'Provides conceptual background when discussing broadly shared biological structures.',
    limitation: 'A conserved feature alone does NOT establish immune protection or vaccine effectiveness.',
    color: '#0B716D',
  },
  {
    id: 'recognition',
    label: 'Immune Recognition',
    definition: 'The process by which immune proteins (such as antibodies) recognize specific shapes called epitopes on antigens.',
    significance: 'Explains how adaptive immunity distinguishes unfamiliar molecules.',
    limitation: 'Conceptual diagrams do not model actual binding strength or immune escape.',
    color: '#4776C7',
  },
  {
    id: 'validation',
    label: 'Scientific Validation',
    definition: 'Controlled laboratory and preclinical studies testing safety, stability, and biological hypotheses.',
    significance: 'Separates theoretical patterns from reproducible scientific evidence.',
    limitation: 'Computational software demos are never substitutes for laboratory validation.',
    color: '#7068BC',
  },
  {
    id: 'clinical',
    label: 'Clinical Evidence',
    definition: 'Human clinical trials demonstrating both safety and measurable protection in real populations.',
    significance: 'Required before any vaccine or therapeutic can be approved for public use.',
    limitation: 'As verified via WHO, no licensed human Nipah vaccine is currently available.',
    color: '#075451',
  },
];

export const ConservedVaccineEducation: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('conservation');
  const [openTellUs, setOpenTellUs] = useState(false);
  const [openEvidence, setOpenEvidence] = useState(false);

  const active = STAGES.find((s) => s.id === activeId) ?? STAGES[1];

  return (
    <section id="ga-vaccines" className="grid grid-cols-1 lg:grid-cols-12 gap-5 scroll-mt-20">
      {/* LEFT: Understanding Conserved Vulnerabilities Interactive Flow */}
      <div className="lg:col-span-7 rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">
            Understanding Conserved Vulnerabilities
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Select any stage to understand how biological concepts connect to rigorous evidence.
          </p>
        </div>

        {/* 5-Stage Interactive Diagram */}
        <div className="flex flex-wrap items-center gap-2">
          {STAGES.map((st, idx) => {
            const selected = st.id === activeId;
            return (
              <React.Fragment key={st.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(st.id)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                    selected
                      ? 'text-white border-transparent shadow-sm'
                      : 'bg-[#F5F7F8] border-[#E1E7EA] text-[#172B34] hover:border-[#0B716D]/50'
                  }`}
                  style={selected ? { backgroundColor: st.color } : undefined}
                >
                  {st.label}
                </button>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-[#9AAAB0] hidden sm:inline shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Selected Stage Details */}
        <div
          className="p-4 rounded-lg bg-[#F5F7F8] border border-[#E1E7EA] border-l-[3px] space-y-2.5 text-xs"
          style={{ borderLeftColor: active.color }}
        >
          <div className="font-heading font-bold text-sm text-[#172B34]">{active.label}</div>
          <p className="text-[#172B34] leading-relaxed">
            <strong className="font-mono text-[10px] uppercase text-[#71818B] mr-1.5">Definition:</strong>
            {active.definition}
          </p>
          <p className="text-[#4B5D67] leading-relaxed">
            <strong className="font-mono text-[10px] uppercase text-[#71818B] mr-1.5">Significance:</strong>
            {active.significance}
          </p>
          <p className="text-[#71818B] leading-relaxed">
            <strong className="font-mono text-[10px] uppercase text-[#C95252] mr-1.5">Limitation:</strong>
            {active.limitation}
          </p>
          <a
            href={WHO_FACT_SHEET.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0B716D] hover:underline pt-1"
          >
            WHO Nipah Fact Sheet <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* RIGHT: Conservation and Vaccine Research */}
      <div className="lg:col-span-5 rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">
            Conservation and Vaccine Research
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Generic conceptual illustration of immune recognition—no target design instructions.
          </p>
        </div>

        {/* Generic Antigen / Epitope / Antibody Vector Graphic */}
        <div className="rounded-lg bg-[#08171F] p-4 flex items-center justify-center">
          <svg viewBox="0 0 320 112" className="w-full h-auto max-w-[320px]" role="img" aria-label="Generic diagram of antigen, epitope, and Y-shaped antibody recognition">
            {/* Antigen */}
            <circle cx="84" cy="58" r="34" fill="#183f4a" stroke="#20A69B" strokeWidth="2" />
            <text x="84" y="56" fontSize="10" fill="#dff4ee" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">ANTIGEN</text>
            <text x="84" y="69" fontSize="8" fill="#88b8bd" textAnchor="middle" fontFamily="Inter, sans-serif">generic marker</text>

            {/* Epitope highlight */}
            <path d="M113 42 A34 34 0 0 1 113 74" fill="none" stroke="#D89A38" strokeWidth="5" strokeLinecap="round" />
            <text x="150" y="25" fontSize="9" fill="#D89A38" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">EPITOPE</text>
            <line x1="142" y1="29" x2="117" y2="48" stroke="#D89A38" strokeWidth="1" strokeDasharray="3 2" />

            {/* Y-Shaped Antibody */}
            <g transform="translate(185, 58)">
              <line x1="0" y1="0" x2="48" y2="0" stroke="#7eb6e0" strokeWidth="6" strokeLinecap="round" />
              <line x1="0" y1="0" x2="-26" y2="-18" stroke="#4776C7" strokeWidth="6" strokeLinecap="round" />
              <line x1="0" y1="0" x2="-26" y2="18" stroke="#4776C7" strokeWidth="6" strokeLinecap="round" />
              <circle cx="-29" cy="-20" r="5" fill="#D89A38" />
              <circle cx="-29" cy="20" r="5" fill="#D89A38" />
              <text x="38" y="24" fontSize="10" fill="#c9daf4" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">ANTIBODY</text>
              <text x="38" y="36" fontSize="8" fill="#8ea8c7" textAnchor="middle" fontFamily="Inter, sans-serif">Y-shaped protein</text>
            </g>
          </svg>
        </div>

        {/* Expandable Educational Sections */}
        <div className="space-y-2 text-xs">
          <button
            type="button"
            onClick={() => setOpenTellUs((v) => !v)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E1E7EA] bg-[#F5F7F8] flex items-center justify-between font-medium text-[#172B34]"
          >
            <span>What does conservation tell us?</span>
            {openTellUs ? <ChevronUp className="w-4 h-4 text-[#0B716D]" /> : <ChevronDown className="w-4 h-4 text-[#71818B]" />}
          </button>
          {openTellUs && (
            <p className="px-3.5 py-2 text-[#4B5D67] leading-relaxed">
              Conservation describes features that stay similar across versions. On its own, it does
              not prove an antibody binds effectively, prevents disease, or remains safe in humans.
            </p>
          )}

          <button
            type="button"
            onClick={() => setOpenEvidence((v) => !v)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E1E7EA] bg-[#F5F7F8] flex items-center justify-between font-medium text-[#172B34]"
          >
            <span>What evidence is still required?</span>
            {openEvidence ? <ChevronUp className="w-4 h-4 text-[#0B716D]" /> : <ChevronDown className="w-4 h-4 text-[#71818B]" />}
          </button>
          {openEvidence && (
            <p className="px-3.5 py-2 text-[#4B5D67] leading-relaxed">
              Peer-reviewed preclinical research, rigorous safety profiling, and multi-phase human
              clinical trials are required before any vaccine candidate can be established as effective.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
