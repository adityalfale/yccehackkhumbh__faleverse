import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { SupportedPathogen } from './supportedPathogens';
import { PathogenIllustration } from './PathogenIllustration';

interface SelectedPathogenBarProps {
  pathogen: SupportedPathogen;
  onChangePathogen: () => void;
}

export const SelectedPathogenBar: React.FC<SelectedPathogenBarProps> = ({
  pathogen,
  onChangePathogen,
}) => {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-surface border border-line"
      role="region"
      aria-label="Selected pathogen context"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded overflow-hidden border border-immerse-border bg-immerse-bg shrink-0">
          <PathogenIllustration size="thumbnail" className="w-full h-full" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-muted leading-none">
            Selected Pathogen
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-heading font-semibold text-sm text-ink truncate">
              {pathogen.name}
            </span>
            <span className="font-mono text-xs text-accent font-medium">
              {pathogen.abbreviation}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onChangePathogen}
        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border border-line bg-canvas hover:bg-accent-subtle hover:border-accent/40 text-xs font-medium text-ink transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        aria-label="Change selected pathogen"
      >
        <ArrowLeftRight className="w-3.5 h-3.5 text-accent" />
        <span>Change Pathogen</span>
      </button>
    </div>
  );
};
