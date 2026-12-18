import React, { useState } from 'react';
import { Copy, Download, Maximize2, Minimize2, Square, Check } from 'lucide-react';
import { MLRunRecord, formatDuration, triggerTextDownload } from '../../services/mlApi';

interface TrainingMonitorProps {
  run: MLRunRecord | null;
  onCancel?: () => void;
}

const STATUS_BADGE: Record<string, string> = {
  idle: 'bg-[#1a2f3c] text-[#9bb3bf]',
  preparing: 'bg-sky-500/20 text-sky-300',
  training: 'bg-teal-500/20 text-teal-300',
  validating: 'bg-indigo-500/20 text-indigo-300',
  completed: 'bg-emerald-500/20 text-emerald-300',
  failed: 'bg-rose-500/20 text-rose-300',
  cancelled: 'bg-amber-500/20 text-amber-300',
};

export const TrainingMonitor: React.FC<TrainingMonitorProps> = ({ run, onCancel }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const live = run?.live;
  const status = live?.status ?? run?.status ?? 'idle';
  const logs = live?.logs ?? run?.logs ?? [];
  const isActive = status === 'preparing' || status === 'training' || status === 'validating';
  const progressPct = live?.progressPct ?? (status === 'completed' ? 100 : 0);
  const elapsedMs = live?.elapsedMs ?? run?.trainDurationMs ?? 0;
  const currentOp =
    live?.operation ??
    (status === 'completed'
      ? 'Training completed — ready for held-out test'
      : status === 'failed'
        ? run?.errorMessage || 'Training failed'
        : status === 'cancelled'
          ? 'Training cancelled'
          : 'Configure parameters and click Start Training');

  const logText = logs.map((l) => `[${l.timestamp.slice(11, 23)}] [${l.level}] ${l.message}`).join('\n');

  const copyLogs = async () => {
    try {
      await navigator.clipboard.writeText(logText || 'No logs recorded yet.');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-xl bg-[#0B1720] border border-[#1d3442] text-slate-100 overflow-hidden shadow-lg">
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center border-b border-[#192f3c]">
        {/* Abstract Network Presentation Visual */}
        <div className="lg:col-span-4 flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 rounded-lg bg-[#081219] border border-[#1e3846] flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
              <g stroke="#20A69B" strokeOpacity="0.45" strokeWidth="1.2">
                <line x1="16" y1="20" x2="40" y2="16" />
                <line x1="16" y1="20" x2="40" y2="40" />
                <line x1="16" y1="40" x2="40" y2="40" />
                <line x1="16" y1="60" x2="40" y2="40" />
                <line x1="16" y1="60" x2="40" y2="64" />
                <line x1="40" y1="16" x2="64" y2="30" />
                <line x1="40" y1="40" x2="64" y2="30" />
                <line x1="40" y1="40" x2="64" y2="52" />
                <line x1="40" y1="64" x2="64" y2="52" />
              </g>
              {[
                [16, 20],
                [16, 40],
                [16, 60],
                [40, 16],
                [40, 40],
                [40, 64],
                [64, 30],
                [64, 52],
              ].map(([cx, cy], i) => (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill={i >= 6 ? '#4776C7' : '#20A69B'}
                  className={isActive ? 'animate-pulse' : ''}
                  style={{ animationDelay: `${i * 120}ms` }}
                />
              ))}
            </svg>
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase font-semibold ${STATUS_BADGE[status] ?? STATUS_BADGE.idle}`}>
                {status}
              </span>
              {run && (
                <span className="font-mono text-[10px] text-[#8eb0be]">{run.runId}</span>
              )}
            </div>
            <div className="font-heading font-semibold text-sm text-white truncate">
              {run?.modelLabel ?? 'No Active Experiment'}
            </div>
            <div className="text-[9.5px] font-mono text-[#698795]">
              Abstract presentation visual · not model architecture
            </div>
          </div>
        </div>

        {/* Status Metrics */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#cde3e8] font-medium truncate">{currentOp}</span>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#8eb0be] tabular-nums">
              {run && (
                <span>
                  Fold: {live?.currentFold ?? run.cvFoldsData?.length ?? 0}/{live?.totalFolds ?? run.cvFolds}
                </span>
              )}
              <span>Duration: {elapsedMs ? formatDuration(elapsedMs) : '—'}</span>
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-[#152834] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                status === 'failed' ? 'bg-[#C95252]' : status === 'cancelled' ? 'bg-[#D89A38]' : 'bg-[#20A69B]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono text-[#698795]">
              {run ? `${run.experimentName} · ${run.trainPct}/${run.testPct} split · seed ${run.randomSeed}` : 'Live execution console'}
            </span>
            <div className="flex items-center gap-1.5">
              {isActive && onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-2.5 py-1 rounded bg-[#C95252]/20 border border-[#C95252]/50 text-[#f3a4a4] text-[10.5px] font-mono inline-flex items-center gap-1 hover:bg-[#C95252]/30"
                >
                  <Square className="w-3 h-3" /> Cancel
                </button>
              )}
              <button
                type="button"
                onClick={copyLogs}
                className="px-2 py-1 rounded bg-[#142632] border border-[#243d4d] text-[#b4cad4] text-[10.5px] font-mono inline-flex items-center gap-1 hover:text-white"
              >
                {copied ? <Check className="w-3 h-3 text-[#20A69B]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                disabled={!logs.length}
                onClick={() => triggerTextDownload(`${run?.runId ?? 'ml'}_logs.txt`, logText, 'text/plain;charset=utf-8')}
                className="px-2 py-1 rounded bg-[#142632] border border-[#243d4d] text-[#b4cad4] text-[10.5px] font-mono inline-flex items-center gap-1 hover:text-white disabled:opacity-40"
              >
                <Download className="w-3 h-3" /> Logs
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="p-1 rounded bg-[#142632] border border-[#243d4d] text-[#b4cad4] hover:text-white"
                aria-label="Toggle console size"
              >
                {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Monospace Console */}
      <div
        className={`bg-[#071117] px-4 py-3 font-mono text-[11px] leading-relaxed overflow-y-auto space-y-0.5 ${
          expanded ? 'max-h-[420px]' : 'max-h-[175px]'
        }`}
      >
        {logs.length === 0 ? (
          <div className="text-[#4f6d7a]">[IDLE] Ready to execute Scikit-learn demonstration pipeline.</div>
        ) : (
          logs.map((entry, idx) => (
            <div key={idx} className="flex gap-2">
              <span className="text-[#4e6f7d] shrink-0">{entry.timestamp.slice(11, 23)}</span>
              <span
                className={`shrink-0 ${
                  entry.level === 'ERROR'
                    ? 'text-[#e07272]'
                    : entry.level === 'WARN'
                      ? 'text-[#e8ba66]'
                      : 'text-[#52c4bc]'
                }`}
              >
                [{entry.level}]
              </span>
              <span className="text-[#d4e4e9] break-words">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
