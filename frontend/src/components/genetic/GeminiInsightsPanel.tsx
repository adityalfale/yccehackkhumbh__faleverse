import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  Download,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { GeneticAnalysisRun } from '../../stores/useGeneticStore';

interface GeminiInsightsPanelProps {
  run: GeneticAnalysisRun;
  isRegenerating: boolean;
  onRegenerate: () => void;
  onDownloadMarkdown: () => void;
}

export const GeminiInsightsPanel: React.FC<GeminiInsightsPanelProps> = ({
  run,
  isRegenerating,
  onRegenerate,
  onDownloadMarkdown,
}) => {
  const { insights, summary } = run;
  const [copied, setCopied] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const isGemini = insights.source === 'gemini';

  const handleCopy = async () => {
    const text = [
      `BioScope — ${insights.source_label}`,
      `Summary: ${insights.executive_summary}`,
      `Data Quality: ${insights.data_quality}`,
      `Recommendations:\n${insights.recommendations.map((r) => `- ${r}`).join('\n')}`,
      `Limitations:\n${insights.limitations.map((l) => `- ${l}`).join('\n')}`,
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard denials
    }
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EEF2F3]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading font-bold text-base text-[#172B34]">
              AI Analysis &amp; Insights
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                isGemini
                  ? 'bg-[#EEF3FB] text-[#4776C7] border-[#C9DAF4]'
                  : 'bg-[#F5F7F8] text-[#71818B] border-[#E1E7EA]'
              }`}
            >
              {isGemini ? <Sparkles className="w-3 h-3" /> : <Info className="w-3 h-3" />}
              {insights.source_label}
            </span>
          </div>
          {!isGemini && insights.fallback_reason && (
            <p className="text-[10.5px] text-[#71818B] mt-1">{insights.fallback_reason}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E1E7EA] text-[11px] text-[#172B34] hover:border-[#0B716D]/50"
            title="Copy summary"
          >
            {copied ? <Check className="w-3 h-3 text-[#0B716D]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isRegenerating}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E1E7EA] text-[11px] text-[#172B34] hover:border-[#0B716D]/50 disabled:opacity-45"
            title="Regenerate explanation"
          >
            <RefreshCw className={`w-3 h-3 ${isRegenerating ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B716D] hover:bg-[#075451] text-white text-[11px] font-medium"
          >
            <Download className="w-3 h-3" />
            .md
          </button>
        </div>
      </div>

      {/* Document-style sections */}
      <div className="space-y-3.5 text-xs leading-relaxed flex-1">
        <div>
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D] font-semibold mb-1">
            Dataset Summary
          </h4>
          <p className="text-[#172B34]">{insights.executive_summary}</p>
        </div>

        <div className="pt-2.5 border-t border-[#F0F4F6]">
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D] font-semibold mb-1">
            Data Quality
          </h4>
          <p className="text-[#4B5D67]">{insights.data_quality}</p>
        </div>

        <div className="pt-2.5 border-t border-[#F0F4F6]">
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D] font-semibold mb-1">
            Observations
          </h4>
          <ul className="space-y-1 text-[#4B5D67]">
            {insights.consistency_observations.map((o, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#20A69B] mt-2 shrink-0" />
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2.5 border-t border-[#F0F4F6]">
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D] font-semibold mb-1">
            Recommendations
          </h4>
          <ul className="space-y-1 text-[#4B5D67]">
            {insights.recommendations.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-[#4776C7] mt-2 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2.5 border-t border-[#F0F4F6]">
          <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#71818B] font-semibold mb-1">
            Limitations
          </h4>
          <ul className="space-y-1 text-[#71818B] text-[11px]">
            {insights.limitations.map((l, i) => (
              <li key={i}>• {l}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Expandable Supporting Statistics */}
      <div className="pt-2 border-t border-[#EEF2F3]">
        <button
          type="button"
          onClick={() => setShowStats((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0B716D] hover:underline"
        >
          {showStats ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {showStats ? 'Hide supporting statistics' : 'View supporting statistics'}
        </button>
        {showStats && (
          <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] font-mono bg-[#F5F7F8] border border-[#E1E7EA] rounded-md p-2.5 tabular-nums">
            <div><span className="text-[#71818B] block text-[9px]">FILES</span>{summary.selectedFileCount}</div>
            <div><span className="text-[#71818B] block text-[9px]">TOTAL</span>{summary.totalRecords}</div>
            <div><span className="text-[#71818B] block text-[9px]">VALID</span>{summary.validRecords}</div>
            <div><span className="text-[#71818B] block text-[9px]">MISSING</span>{summary.missingRecords}</div>
            <div><span className="text-[#71818B] block text-[9px]">INVALID</span>{summary.invalidRecords}</div>
            <div><span className="text-[#71818B] block text-[9px]">DUPLICATES</span>{summary.duplicateRecords}</div>
          </div>
        )}
      </div>
    </section>
  );
};
