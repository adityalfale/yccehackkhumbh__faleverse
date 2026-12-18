import React, { useState } from 'react';
import { SUPPORTED_PATHOGENS, SupportedPathogen } from './supportedPathogens';
import { PathogenSelectionCard } from './PathogenSelectionCard';

interface PathogenSelectorProps {
  onSelectPathogen: (pathogenId: string) => void;
}

export const PathogenSelector: React.FC<PathogenSelectorProps> = ({ onSelectPathogen }) => {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const handleSelect = (pathogen: SupportedPathogen) => {
    if (confirmingId) return;
    setConfirmingId(pathogen.id);
    // Brief tactile confirmation tick so checkmark feedback is perceptible without artificial delay
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      onSelectPathogen(pathogen.id);
    }, prefersReduced ? 0 : 140);
  };

  return (
    <section className="space-y-5" aria-labelledby="select-pathogen-heading">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
          Research Workspace
        </div>
        <h2
          id="select-pathogen-heading"
          className="font-heading font-bold text-xl sm:text-2xl text-ink mt-0.5"
        >
          Select a Pathogen
        </h2>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Choose a pathogen to explore its scientific overview, historical data and interactive
          visualizations.
        </p>
      </div>

      <div className="space-y-4">
        {SUPPORTED_PATHOGENS.map((pathogen) => (
          <PathogenSelectionCard
            key={pathogen.id}
            pathogen={pathogen}
            isConfirming={confirmingId === pathogen.id}
            onSelect={handleSelect}
          />
        ))}
      </div>
    </section>
  );
};
