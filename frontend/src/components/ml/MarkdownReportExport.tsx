import React, { useState } from 'react';
import { Copy, Check, Download, FileCode2, Eye } from 'lucide-react';
import { mlApi, triggerTextDownload } from '../../services/mlApi';

interface MarkdownReportExportProps {
  runId: string | null;
}

export const MarkdownReportExport: React.FC<MarkdownReportExportProps> = ({ runId }) => {
  const [previewKind, setPreviewKind] = useState<'training' | 'eval' | 'history' | null>(null);
  const [previewContent, setPreviewContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const openReport = async (kind: 'training' | 'eval' | 'history', download = false) => {
    setLoading(true);
    try {
      const md = await mlApi.fetchReport(kind, kind === 'history' ? undefined : runId ?? undefined);
      const filename =
        kind === 'training'
          ? 'MODEL_TRAINING_REPORT.md'
          : kind === 'eval'
            ? 'EVAL_REPORT.md'
            : 'EXPERIMENT_HISTORY.md';
      if (download) {
        triggerTextDownload(filename, md);
      } else {
        setPreviewKind(kind);
        setPreviewContent(md);
      }
    } finally {
      setLoading(false);
    }
  };

  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(previewContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const cards: { kind: 'training' | 'eval' | 'history'; file: string; desc: string; needsRun: boolean }[] = [
    { kind: 'training', file: 'MODEL_TRAINING_REPORT.md', desc: 'Config, CV folds, split & training results', needsRun: true },
    { kind: 'eval', file: 'EVAL_REPORT.md', desc: 'Held-out metrics, CM, leakage checks & limits', needsRun: true },
    { kind: 'history', file: 'EXPERIMENT_HISTORY.md', desc: 'Complete SQLite table of all recorded runs', needsRun: false },
  ];

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
      <div>
        <h4 className="font-heading font-bold text-sm text-[#172B34] flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-[#0B716D]" />
          Markdown Reports (Non-Biological Demonstration)
        </h4>
        <p className="text-[11px] text-[#71818B] mt-0.5">
          Preview, copy, or download genuine reports generated directly from SQLite experiment rows.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {cards.map((c) => {
          const disabled = loading || (c.needsRun && !runId);
          return (
            <div key={c.kind} className="p-3.5 rounded-lg bg-[#F8FAFB] border border-[#E1E7EA] flex flex-col justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] font-semibold text-[#172B34]">{c.file}</div>
                <div className="text-[10.5px] text-[#71818B] mt-0.5">{c.desc}</div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => openReport(c.kind, false)}
                  className="flex-1 py-1.5 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D] disabled:opacity-40 text-[11px] font-medium inline-flex items-center justify-center gap-1"
                >
                  <Eye className="w-3 h-3" /> Preview
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => openReport(c.kind, true)}
                  className="flex-1 py-1.5 rounded bg-[#0B716D] hover:bg-[#075451] disabled:opacity-40 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" /> .md
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {previewKind && (
        <div className="rounded-lg border border-[#DCE3E6] bg-[#0B1720] text-slate-100 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[#7ed0cd]">
              {previewKind === 'training'
                ? 'MODEL_TRAINING_REPORT.md'
                : previewKind === 'eval'
                  ? 'EVAL_REPORT.md'
                  : 'EXPERIMENT_HISTORY.md'}
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={copyMd} className="inline-flex items-center gap-1 text-[#b8ced6] hover:text-white">
                {copied ? <Check className="w-3 h-3 text-[#20A69B]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" onClick={() => setPreviewKind(null)} className="text-[#8eb0be] hover:text-white">
                Close
              </button>
            </div>
          </div>
          <pre className="text-[11px] font-mono whitespace-pre-wrap max-h-64 overflow-y-auto text-[#dce9ed]">
            {previewContent}
          </pre>
        </div>
      )}
    </section>
  );
};
