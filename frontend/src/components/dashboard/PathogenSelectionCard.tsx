import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { SupportedPathogen } from './supportedPathogens';
import { PathogenIllustration } from './PathogenIllustration';

interface PathogenSelectionCardProps {
  pathogen: SupportedPathogen;
  isConfirming: boolean;
  onSelect: (pathogen: SupportedPathogen) => void;
}

export const PathogenSelectionCard: React.FC<PathogenSelectionCardProps> = ({
  pathogen,
  isConfirming,
  onSelect,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(pathogen)}
      aria-label={`Select ${pathogen.name} (${pathogen.abbreviation}) to open research overview`}
      className={`group w-full text-left rounded-lg bg-surface border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer p-5 sm:p-6 lg:p-7 flex flex-col md:flex-row md:items-center gap-5 md:gap-7 lg:gap-9 ${
        isConfirming
          ? 'border-accent ring-1 ring-accent/30 bg-accent-subtle/25 shadow-sm'
          : 'border-line hover:border-accent/60 hover:-translate-y-0.5 hover:shadow-md'
      }`}
    >
      {/* LEFT SECTION: Scientific Virion Illustration */}
      <div className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 shrink-0 rounded-lg overflow-hidden border border-immerse-border bg-immerse-bg">
        <PathogenIllustration
          size="card"
          className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transform-none"
        />
      </div>

      {/* CENTER SECTION: Scientific Metadata */}
      <div className="flex-1 min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-heading font-bold text-xl sm:text-2xl text-ink tracking-tight">
            {pathogen.name}
          </h3>
          <span className="px-2 py-0.5 rounded bg-accent-subtle border border-accent/20 text-accent font-mono text-xs font-semibold">
            {pathogen.abbreviation}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-accent ml-0 sm:ml-1">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            Available
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 pt-2 border-t border-line max-w-xl">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
              Classification
            </div>
            <div className="text-sm font-medium text-ink mt-0.5">
              {pathogen.classification}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
              Family
            </div>
            <div className="text-sm font-medium text-ink mt-0.5 font-mono">
              {pathogen.family}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SECTION: Primary Action */}
      <div className="shrink-0 md:self-center pt-1 md:pt-0">
        <span
          className={`inline-flex w-full md:w-auto items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded text-sm font-semibold transition-colors duration-200 ${
            isConfirming
              ? 'bg-accent-hover text-white'
              : 'bg-accent text-white group-hover:bg-accent-hover'
          }`}
        >
          {isConfirming ? (
            <>
              <Check className="w-4 h-4" />
              Selected
            </>
          ) : (
            <>
              Select Pathogen
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transform-none" />
            </>
          )}
        </span>
      </div>
    </button>
  );
};
