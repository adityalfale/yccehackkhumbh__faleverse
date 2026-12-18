import React, { useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Eye,
  Info,
  X,
  Crosshair,
  LogOut,
  Search,
} from 'lucide-react';
import {
  MICRO_VIEWPOINTS,
  MicroSpeed,
  useMicroStore,
} from '../../stores/useMicroStore';

interface MicroHUDProps {
  onRecenter: () => void;
  onExit: () => void;
}

const SPEEDS: MicroSpeed[] = [0.25, 0.5, 1, 1.5];

export const MicroHUD: React.FC<MicroHUDProps> = ({ onRecenter, onExit }) => {
  const {
    activeEnvironment,
    switchEnvironmentSmooth,
    isPlaying,
    togglePlaying,
    playbackSpeed,
    setPlaybackSpeed,
    slowMotionActive,
    enterSlowMotion,
    exitSlowMotion,
    activeViewpoint,
    stepViewpoint,
    selectedObject,
    setSelectedObject,
    inspectionMode,
    setInspectionMode,
    labelsVisible,
    toggleLabels,
    instructionsVisible,
    setInstructionsVisible,
    eduTooltipOpen,
    setEduTooltipOpen,
    triggerReplay,
    transitionFade,
    baseVirusCount,
    baseAntibodyCount,
    extraParticleCount,
    removedAntibodyCount,
    interactionNotice,
    interactionNoticeTick,
    clearInteractionNotice,
  } = useMicroStore();

  const curVirusCount = baseVirusCount + extraParticleCount;
  const curAntibodyCount = Math.max(0, baseAntibodyCount - removedAntibodyCount);

  // Auto-dismiss first-entry instruction after ~6.5s
  useEffect(() => {
    if (!instructionsVisible) return;
    const t = window.setTimeout(() => setInstructionsVisible(false), 6500);
    return () => window.clearTimeout(t);
  }, [instructionsVisible, setInstructionsVisible]);

  // Auto-dismiss interaction outcome pop-up notice after exactly 2 seconds
  useEffect(() => {
    if (!interactionNotice) return;
    const t = window.setTimeout(() => clearInteractionNotice(), 2000);
    return () => window.clearTimeout(t);
  }, [interactionNotice, interactionNoticeTick, clearInteractionNotice]);

  const vpLabel = MICRO_VIEWPOINTS.find((v) => v.id === activeViewpoint)?.label ?? 'Central View';

  return (
    <>
      {/* Smooth environment / viewpoint fade overlay */}
      {transitionFade && (
        <div className="fixed inset-0 z-30 bg-[#081219] pointer-events-none transition-opacity duration-200" />
      )}

      {/* TOP CENTER: Bloodstream | Cellular Environment Segmented Control */}
      <div className="fixed top-14 sm:top-3 left-1/2 -translate-x-1/2 z-30 flex items-center bg-immerse-bg/92 border border-immerse-border rounded-lg p-0.5 text-[11px] font-medium backdrop-blur-md shadow-xl">
        <button
          type="button"
          onClick={() => switchEnvironmentSmooth('bloodstream')}
          className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
            activeEnvironment === 'bloodstream'
              ? 'bg-[#8f2f38] text-white font-semibold'
              : 'text-immerse-muted hover:text-white'
          }`}
        >
          Bloodstream
        </button>
        <button
          type="button"
          onClick={() => switchEnvironmentSmooth('cellular')}
          className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
            activeEnvironment === 'cellular'
              ? 'bg-accent text-white font-semibold'
              : 'text-immerse-muted hover:text-white'
          }`}
        >
          Cellular Environment
        </button>
      </div>

      {/* 2-Second Interaction Outcome Pop-up Notice */}
      {interactionNotice && (
        <div
          key={interactionNoticeTick}
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-20 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-lg bg-immerse-bg/95 border border-amber-400/50 backdrop-blur-md shadow-2xl text-center pointer-events-none max-w-[92vw]"
        >
          <div className="text-[11px] font-medium text-amber-200 whitespace-nowrap">
            {interactionNotice}
          </div>
          <div className="text-[9.5px] font-mono text-immerse-muted">
            Illustrative demo — simplified animation, not real Nipah biology
          </div>
        </div>
      )}

      {/* First-Entry Brief Instruction Toast */}
      {instructionsVisible && !selectedObject && (
        <div className="fixed top-28 sm:top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg bg-immerse-bg/88 border border-immerse-border backdrop-blur text-[11px] text-slate-200 text-center shadow-lg max-w-sm pointer-events-auto flex items-center gap-3">
          <span>
            Look around to explore. Select an object to inspect. Use slow motion to observe interactions.
          </span>
          <button
            type="button"
            onClick={() => setInstructionsVisible(false)}
            className="text-immerse-muted hover:text-white shrink-0"
            aria-label="Dismiss instructions"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Contextual Selected Object Annotation Card */}
      {selectedObject && (
        <div className="fixed top-28 sm:top-16 right-3 sm:right-5 z-30 w-[min(90vw,300px)] rounded-xl bg-immerse-surface/94 border border-immerse-border backdrop-blur-md shadow-2xl p-4 space-y-2.5 text-xs text-slate-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#7ed0cd]">
                {selectedObject.category}
              </div>
              <h3 className="font-heading font-bold text-sm mt-0.5">{selectedObject.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedObject(null);
                setInspectionMode(false);
              }}
              aria-label="Close annotation"
              className="p-1 text-immerse-muted hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">{selectedObject.description}</p>
          {selectedObject.extraNote && (
            <p className="text-[10.5px] text-immerse-muted leading-snug pt-1.5 border-t border-immerse-border/60">
              {selectedObject.extraNote}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-immerse-border">
            {selectedObject.hasInteraction && (
              <button
                type="button"
                onClick={slowMotionActive ? exitSlowMotion : enterSlowMotion}
                className={`flex-1 py-1.5 px-2.5 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${
                  slowMotionActive
                    ? 'bg-immerse-bg border border-accent text-[#7ed0cd]'
                    : 'bg-accent hover:bg-accent-hover text-white'
                }`}
              >
                <Gauge className="w-3 h-3" />
                {slowMotionActive ? 'Resume Normal Speed' : 'Inspect in Slow Motion'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setInspectionMode(!inspectionMode)}
              className={`py-1.5 px-2.5 rounded border text-[11px] inline-flex items-center gap-1 ${
                inspectionMode
                  ? 'border-accent bg-accent/20 text-white'
                  : 'border-immerse-border bg-immerse-bg text-slate-200 hover:border-accent'
              }`}
            >
              <Search className="w-3 h-3" />
              {inspectionMode ? 'Return' : 'Inspect'}
            </button>
            {selectedObject.hasInteraction && (
              <button
                type="button"
                onClick={triggerReplay}
                className="py-1.5 px-2.5 rounded border border-immerse-border bg-immerse-bg text-[11px] text-slate-200 hover:border-accent inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Replay
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Educational Disclosure Popover */}
      {eduTooltipOpen && (
        <div className="fixed bottom-24 right-3 sm:right-5 z-40 w-64 p-3 rounded-lg bg-immerse-bg/95 border border-accent/40 text-[11px] text-slate-200 shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase text-[#7ed0cd]">Educational Note</span>
            <button onClick={() => setEduTooltipOpen(false)} className="text-immerse-muted hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="leading-snug text-slate-300">
            Educational microscopic illustration. Objects and interactions are simplified for
            visualization. No pathogen-specific molecular simulation is performed.
          </p>
        </div>
      )}

      {/* BOTTOM LEFT: Contextual Environment Info */}
      <div className="fixed bottom-16 sm:bottom-5 left-3 sm:left-5 z-20 pointer-events-none hidden md:block">
        <div className="px-3 py-2 rounded-lg bg-immerse-bg/82 border border-immerse-border backdrop-blur text-[10px] font-mono leading-snug">
          <div className="text-[#7ed0cd] uppercase tracking-wider">Microscopic Environment</div>
          <div className="text-white font-semibold mt-0.5">
            {activeEnvironment === 'bloodstream' ? 'Bloodstream' : 'Cellular Environment'} · {vpLabel}
          </div>
          <div className="text-immerse-muted">Interactive educational visualization</div>
          <div className="mt-1 pt-1 border-t border-immerse-border/60 text-slate-200 flex items-center gap-2">
            <span>Demo Ratio</span>
            <span className="text-amber-300">{curVirusCount} particles</span>
            <span className="text-immerse-muted">:</span>
            <span className="text-[#7ed0cd]">{curAntibodyCount} antibodies</span>
          </div>
        </div>
      </div>

      {/* BOTTOM CENTER: Floating Playback Toolbar */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-immerse-bg/92 border border-immerse-border backdrop-blur-md shadow-2xl text-[11px] max-w-[96vw]">
        <button
          type="button"
          onClick={triggerReplay}
          title="Restart interaction clips"
          aria-label="Restart interaction clips"
          className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => stepViewpoint(-1)}
          title="Previous viewpoint"
          aria-label="Previous viewpoint"
          className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={togglePlaying}
          aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
          className="px-2.5 py-1.5 rounded bg-accent hover:bg-accent-hover text-white font-semibold inline-flex items-center gap-1"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          onClick={() => stepViewpoint(1)}
          title="Next viewpoint"
          aria-label="Next viewpoint"
          className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 bg-immerse-border mx-1 hidden sm:inline-block" />

        {/* Slow Motion Speed Selector */}
        <div className="inline-flex items-center rounded bg-immerse-surface border border-immerse-border p-0.5 text-[10px] font-mono">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setPlaybackSpeed(sp)}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                playbackSpeed === sp
                  ? 'bg-accent text-white font-semibold'
                  : 'text-immerse-muted hover:text-white'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRecenter}
          title="Recenter view"
          aria-label="Recenter view"
          className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* BOTTOM RIGHT: Labels, Info, Exit */}
      <div className="fixed bottom-16 sm:bottom-5 right-3 sm:right-5 z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLabels}
          title="Toggle labels"
          aria-label="Toggle labels"
          className={`p-2 rounded-lg border backdrop-blur ${
            labelsVisible
              ? 'border-accent bg-accent/25 text-[#7ed0cd]'
              : 'border-immerse-border bg-immerse-bg/85 text-immerse-muted hover:text-white'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setEduTooltipOpen(!eduTooltipOpen);
            setInstructionsVisible(false);
          }}
          title="Educational info & instructions"
          aria-label="Educational info"
          className="p-2 rounded-lg border border-immerse-border bg-immerse-bg/85 text-immerse-muted hover:text-white backdrop-blur"
        >
          <Info className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onExit}
          title="Exit to Anatomy"
          aria-label="Exit microscopic view"
          className="p-2 rounded-lg border border-immerse-border bg-immerse-bg/85 text-immerse-muted hover:text-white backdrop-blur"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
};
