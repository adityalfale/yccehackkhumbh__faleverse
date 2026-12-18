import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Maximize2,
  Minimize2,
  Eye,
} from 'lucide-react';
import {
  ORGAN_CHAPTERS,
  PlaybackSpeed,
  getChapterForTime,
  useOrganStore,
} from '../../stores/useOrganStore';

interface OrganTimelineBarProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 1.5, 2];

export const OrganTimelineBar: React.FC<OrganTimelineBarProps> = ({
  isFullscreen,
  onToggleFullscreen,
  showLabels,
  onToggleLabels,
}) => {
  const {
    currentTime,
    duration,
    isPlaying,
    playbackSpeed,
    hasEnded,
    togglePlay,
    restart,
    seek,
    prevChapter,
    nextChapter,
    jumpToChapter,
    setPlaybackSpeed,
  } = useOrganStore();

  const activeChapter = getChapterForTime(currentTime);
  const pct = Math.max(0, Math.min(100, (currentTime / duration) * 100));

  return (
    <div className="fixed bottom-12 sm:bottom-14 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,760px)] rounded-xl bg-immerse-bg/92 border border-immerse-border backdrop-blur-md shadow-2xl px-3.5 py-2.5 text-slate-100 space-y-2">
      {/* Chapter Markers Row */}
      <div className="hidden sm:grid grid-cols-4 gap-1 text-[10px] font-mono">
        {ORGAN_CHAPTERS.map((ch) => {
          const isCurrent = ch.index === activeChapter.index;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => jumpToChapter(ch.index)}
              className={`px-2 py-0.5 rounded text-left truncate transition-colors ${
                isCurrent
                  ? 'bg-accent/25 text-[#7ed0cd] border border-accent/40'
                  : 'text-immerse-muted hover:text-white border border-transparent'
              }`}
              title={`${ch.title} (${ch.start}s–${ch.end}s)`}
            >
              {ch.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Scrubber Bar */}
      <div className="relative flex items-center h-4">
        <div className="w-full h-1.5 rounded-full bg-immerse-surface overflow-hidden relative">
          <div
            className="h-full bg-gradient-to-r from-[#086B68] to-[#20A69B] rounded-full transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
          {/* Chapter tick marks */}
          {ORGAN_CHAPTERS.slice(1).map((ch) => (
            <span
              key={`tick-${ch.id}`}
              style={{ left: `${(ch.start / duration) * 100}%` }}
              className="absolute top-0 bottom-0 w-px bg-white/35"
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.05}
          value={currentTime}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Organ presentation playback scrubber"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={togglePlay}
            className="px-2.5 py-1.5 rounded bg-accent hover:bg-accent-hover text-white inline-flex items-center gap-1.5 font-semibold text-[11px] transition-colors"
            aria-label={isPlaying ? 'Pause animation' : hasEnded ? 'Replay animation' : 'Play animation'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline">{isPlaying ? 'Pause' : hasEnded ? 'Replay' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={restart}
            title="Restart"
            aria-label="Restart animation"
            className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={prevChapter}
            title="Previous chapter"
            aria-label="Previous chapter"
            className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={nextChapter}
            title="Next chapter"
            aria-label="Next chapter"
            className="p-1.5 rounded hover:bg-immerse-surface text-immerse-muted hover:text-white"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <span className="ml-2 font-mono text-[11px] text-slate-300 tabular-nums">
            {formatClock(currentTime)} <span className="text-immerse-muted">/ {formatClock(duration)}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Speed Selector */}
          <div className="inline-flex rounded bg-immerse-surface border border-immerse-border p-0.5 text-[10px] font-mono">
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
            onClick={onToggleLabels}
            title="Toggle annotations"
            aria-label="Toggle annotations"
            className={`p-1.5 rounded border transition-colors ${
              showLabels
                ? 'border-accent bg-accent/20 text-[#7ed0cd]'
                : 'border-immerse-border text-immerse-muted hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded border border-immerse-border text-immerse-muted hover:text-white"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
