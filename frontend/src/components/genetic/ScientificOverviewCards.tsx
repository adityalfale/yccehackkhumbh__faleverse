import React from 'react';
import { GitBranch, Shuffle, Shield, Lock, ArrowRight } from 'lucide-react';

interface ScientificOverviewCardsProps {
  onExplore: (sectionId: string) => void;
}

const CARDS = [
  {
    id: 'variation',
    title: 'Genetic Variation',
    desc: 'Genetic information can change gradually when viruses copy themselves across replication cycles.',
    icon: <GitBranch className="w-4 h-4 text-[#0B716D]" />,
    bg: 'bg-[#DDF4EE]',
    target: 'ga-variation',
    svg: (
      <svg viewBox="0 0 120 26" className="w-full h-6" aria-hidden="true">
        <path d="M4 13 Q30 4, 60 13 T116 13" fill="none" stroke="#20A69B" strokeWidth="2" />
        <circle cx="28" cy="9" r="3" fill="#0B716D" />
        <circle cx="62" cy="13" r="3" fill="#D89A38" />
        <circle cx="94" cy="17" r="3" fill="#0B716D" />
      </svg>
    ),
  },
  {
    id: 'mutation',
    title: 'Mutation',
    desc: 'A single change in genetic information may be neutral, alter structure slightly, or affect function.',
    icon: <Shuffle className="w-4 h-4 text-[#D89A38]" />,
    bg: 'bg-[#FEF6E6]',
    target: 'ga-compare',
    svg: (
      <svg viewBox="0 0 120 26" className="w-full h-6" aria-hidden="true">
        {[12, 32, 52, 72, 92, 108].map((x, i) => (
          <rect
            key={x}
            x={x - 5}
            y={7}
            width={10}
            height={12}
            rx={3}
            fill={i === 3 ? '#D89A38' : '#20A69B'}
            opacity={i === 3 ? 1 : 0.65}
          />
        ))}
      </svg>
    ),
  },
  {
    id: 'conserved',
    title: 'Conserved Region',
    desc: 'Some molecular regions remain relatively unchanged across versions because they support core roles.',
    icon: <Shield className="w-4 h-4 text-[#4776C7]" />,
    bg: 'bg-[#EEF3FB]',
    target: 'ga-conservation',
    svg: (
      <svg viewBox="0 0 120 26" className="w-full h-6" aria-hidden="true">
        <rect x="8" y="8" width="104" height="10" rx="5" fill="#E1E7EA" />
        <rect x="26" y="8" width="68" height="10" rx="5" fill="#0B716D" />
      </svg>
    ),
  },
  {
    id: 'constraint',
    title: 'Mutation Constraint',
    desc: 'Certain structural changes can interfere with an essential biological function, limiting tolerated variation.',
    icon: <Lock className="w-4 h-4 text-[#7068BC]" />,
    bg: 'bg-[#F1EFFB]',
    target: 'ga-vaccines',
    svg: (
      <svg viewBox="0 0 120 26" className="w-full h-6" aria-hidden="true">
        <line x1="8" y1="13" x2="112" y2="13" stroke="#7068BC" strokeWidth="1.5" strokeDasharray="4 4" />
        <rect x="44" y="5" width="32" height="16" rx="4" fill="#F1EFFB" stroke="#7068BC" strokeWidth="1.8" />
        <circle cx="60" cy="13" r="3" fill="#7068BC" />
      </svg>
    ),
  },
];

export const ScientificOverviewCards: React.FC<ScientificOverviewCardsProps> = ({ onExplore }) => {
  return (
    <section id="ga-overview" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 scroll-mt-20">
      {CARDS.map((card) => (
        <article
          key={card.id}
          className="rounded-lg bg-white border border-[#E1E7EA] p-5 flex flex-col justify-between gap-3 hover:border-[#0B716D]/40 hover:-translate-y-0.5 transition-all duration-200"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${card.bg}`}>
                {card.icon}
              </div>
              <h3 className="font-heading font-semibold text-sm text-[#172B34]">{card.title}</h3>
            </div>
            <p className="text-xs text-[#64747D] leading-relaxed">{card.desc}</p>
            <div className="py-1.5 px-2 rounded bg-[#F5F7F8] border border-[#EEF2F3]">{card.svg}</div>
          </div>
          <button
            type="button"
            onClick={() => onExplore(card.target)}
            className="self-start inline-flex items-center gap-1 text-xs font-semibold text-[#0B716D] hover:text-[#075451] transition-colors pt-1"
          >
            Explore
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </article>
      ))}
    </section>
  );
};
