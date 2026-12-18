import React from 'react';
import {
  Brain,
  Wind,
  ChevronRight,
  ChevronLeft,
  Info,
  Microscope,
  Scissors,
  Columns2,
  RotateCcw,
  ExternalLink,
  Play,
  Glasses,
} from 'lucide-react';
import { getChapterForTime, useOrganStore } from '../../stores/useOrganStore';
import { WHO_FACT_SHEET } from '../../data/nipahData';

interface OrganInfoPanelProps {
  organ: 'brain' | 'lungs';
  onSwitchOrgan: (organ: 'brain' | 'lungs') => void;
  onExploreTissue: () => void;
  onToggleCrossSection: () => void;
  onCompare: () => void;
  onResetView: () => void;
  onEnterVR: () => void;
  crossSectionActive: boolean;
}

export const OrganInfoPanel: React.FC<OrganInfoPanelProps> = ({
  organ,
  onSwitchOrgan,
  onExploreTissue,
  onToggleCrossSection,
  onCompare,
  onResetView,
  onEnterVR,
  crossSectionActive,
}) => {
  const {
    currentTime,
    viewMode,
    hasEnded,
    isPlaying,
    play,
    restart,
    setViewMode,
    panelCollapsed,
    setPanelCollapsed,
    eduInfoOpen,
    setEduInfoOpen,
  } = useOrganStore();

  const chapter = getChapterForTime(currentTime);
  const isBrain = organ === 'brain';
  const observation =
    viewMode === 'compare'
      ? 'Side-by-side synchronized comparison: healthy tissue architecture (left) vs illustrative inflammatory swelling & disorganization (right).'
      : viewMode === 'microscopic'
        ? 'Interactive 360° cellular field containing irregular cell geometry, nuclei, supporting fibers, and generic Y-shaped antibodies.'
        : isBrain
          ? chapter.brainObservation
          : chapter.lungObservation;

  if (panelCollapsed) {
    return (
      <button
        type="button"
        onClick={() => setPanelCollapsed(false)}
        aria-label="Expand clinical panel"
        className="fixed top-16 right-3 z-30 px-2.5 py-2 rounded-lg bg-immerse-surface/95 border border-immerse-border text-xs text-slate-200 hover:border-accent flex items-center gap-1.5 backdrop-blur shadow-lg"
      >
        <ChevronLeft className="w-3.5 h-3.5 text-[#7ed0cd]" />
        <span className="font-mono text-[10px] uppercase">{isBrain ? 'Brain' : 'Lungs'}</span>
      </button>
    );
  }

  return (
    <aside className="fixed top-16 right-3 sm:right-5 z-30 w-[min(90vw,310px)] max-h-[calc(100vh-14.5rem)] overflow-y-auto dark-scroll rounded-xl bg-immerse-surface/94 border border-immerse-border backdrop-blur-md shadow-2xl p-4 space-y-3 text-xs text-slate-100">
      {/* Header + Collapse */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-immerse-border">
        <div className="flex items-center gap-2 min-w-0">
          {isBrain ? (
            <Brain className="w-4 h-4 text-clinical shrink-0" />
          ) : (
            <Wind className="w-4 h-4 text-clinical shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-widest text-immerse-muted">
              Organ
            </div>
            <h2 className="font-heading font-bold text-sm leading-tight">
              {isBrain ? 'Brain' : 'Lungs'}
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <div className="inline-flex rounded border border-immerse-border bg-immerse-bg p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => onSwitchOrgan('brain')}
              className={`px-1.5 py-0.5 rounded ${isBrain ? 'bg-accent text-white' : 'text-immerse-muted'}`}
            >
              Brain
            </button>
            <button
              type="button"
              onClick={() => onSwitchOrgan('lungs')}
              className={`px-1.5 py-0.5 rounded ${!isBrain ? 'bg-accent text-white' : 'text-immerse-muted'}`}
            >
              Lungs
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPanelCollapsed(true)}
            aria-label="Collapse panel"
            className="p-1 rounded text-immerse-muted hover:text-white"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metadata fields */}
      <div className="space-y-2.5 text-[11px] leading-relaxed">
        <div>
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-immerse-muted block">
            Current View
          </span>
          <span className="text-[#7ed0cd] font-medium">
            {viewMode === 'compare'
              ? 'Healthy vs Inflamed Compare'
              : viewMode === 'microscopic'
                ? 'Microscopic Education'
                : viewMode === 'tissue'
                  ? 'Tissue Cutaway'
                  : chapter.title}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-immerse-border/60">
          <div>
            <span className="font-mono text-[9.5px] uppercase text-immerse-muted block">System</span>
            <span className="text-slate-200">
              {isBrain ? 'Central Nervous' : 'Respiratory'}
            </span>
          </div>
          <div>
            <span className="font-mono text-[9.5px] uppercase text-immerse-muted block">Function</span>
            <span className="text-slate-200">
              {isBrain ? 'Cognition & control' : 'Gas exchange (O₂/CO₂)'}
            </span>
          </div>
        </div>

        <div className="pt-1.5 border-t border-immerse-border/60">
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-immerse-muted block">
            Observation
          </span>
          <p className="text-slate-300 mt-0.5">{observation}</p>
        </div>

        <div className="pt-1.5 border-t border-immerse-border/60">
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-clinical block">
            Clinical Context
          </span>
          <p className="text-slate-300 mt-0.5">
            {isBrain
              ? 'Encephalitis (brain inflammation) is a documented complication of Nipah disease.'
              : 'Acute respiratory illness, cough, and difficulty breathing are documented in Nipah disease.'}
          </p>
        </div>
      </div>

      {/* Prominent Play CTA on initial frame / End-of-playback actions */}
      {!isPlaying && (currentTime === 0 || hasEnded) && viewMode === 'anatomy' && (
        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            onClick={hasEnded ? restart : play}
            className="w-full py-2 rounded bg-accent hover:bg-accent-hover text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            {hasEnded ? 'Replay Animation' : 'Play Animation'}
          </button>
          {hasEnded && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onEnterVR}
                className="py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-[10px] inline-flex items-center justify-center gap-1"
              >
                <Glasses className="w-3 h-3" /> Enter VR
              </button>
              <button
                type="button"
                onClick={() => setViewMode('anatomy')}
                className="py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-[10px]"
              >
                Return
              </button>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-immerse-border">
        <button
          type="button"
          onClick={onExploreTissue}
          className="py-1.5 px-2 rounded bg-immerse-bg border border-immerse-border hover:border-[#7ed0cd] text-[10.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors"
        >
          <Microscope className="w-3 h-3 text-[#7ed0cd]" />
          Explore Tissue
        </button>
        <button
          type="button"
          onClick={onToggleCrossSection}
          className={`py-1.5 px-2 rounded border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors ${
            crossSectionActive
              ? 'border-accent bg-accent/20 text-white'
              : 'bg-immerse-bg border-immerse-border hover:border-accent'
          }`}
        >
          <Scissors className="w-3 h-3" />
          Cross Section
        </button>
        <button
          type="button"
          onClick={onCompare}
          className={`py-1.5 px-2 rounded border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors ${
            viewMode === 'compare'
              ? 'border-accent bg-accent/20 text-white'
              : 'bg-immerse-bg border-immerse-border hover:border-accent'
          }`}
        >
          <Columns2 className="w-3 h-3" />
          Compare
        </button>
        <button
          type="button"
          onClick={onResetView}
          className="py-1.5 px-2 rounded bg-immerse-bg border border-immerse-border hover:border-accent text-[10.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Reset View
        </button>
      </div>

      {/* Footer: Scientific Source + Compact Educational Visualization Info Trigger */}
      <div className="pt-2 border-t border-immerse-border/60 flex items-center justify-between gap-2 text-[10px]">
        <button
          type="button"
          onClick={() => setEduInfoOpen(!eduInfoOpen)}
          className="inline-flex items-center gap-1 text-[#8bc3c7] hover:text-white font-mono"
        >
          <Info className="w-3 h-3" />
          <span>Educational visualization</span>
        </button>
        <a
          href={WHO_FACT_SHEET.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-immerse-muted hover:text-white"
        >
          WHO <ExternalLink className="w-2.5 h-2.5" />
        </a>
      </div>

      {eduInfoOpen && (
        <div className="p-2.5 rounded-lg bg-immerse-bg border border-accent/35 text-[10.5px] text-slate-300 leading-snug">
          This animation illustrates general tissue changes and documented clinical effects.
          Playback time does not represent a patient&apos;s disease timeline.
        </div>
      )}
    </aside>
  );
};
