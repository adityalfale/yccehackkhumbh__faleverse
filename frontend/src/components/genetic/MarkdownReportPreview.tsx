import React, { useState } from 'react';
import { FileCode2, Eye, Download, Copy, Check, X } from 'lucide-react';

interface MarkdownReportPreviewProps {
  geneticMd: string;
  evalMd: string;
  hasRun: boolean;
}

function downloadMd(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const MarkdownReportPreview: React.FC<MarkdownReportPreviewProps> = ({
  geneticMd,
  evalMd,
  hasRun,
}) => {
  const [previewDoc, setPreviewDoc] = useState<{ title: string; content: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-4">
      <div>
        <h3 className="font-heading font-bold text-base text-[#172B34]">
          Markdown Report Exports
        </h3>
        <p className="text-xs text-[#71818B] mt-0.5">
          Download structured Markdown reports (.md) containing calculated statistics, insight source, and genuine software test results.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ReportCard
          filename="GENETIC_ANALYSIS_REPORT.md"
          desc="13-section overview: statistics, quality, historical coverage, insights, educational molecular/organ notes, limitations & WHO references."
          disabled={!hasRun}
          copied={copiedId === 'genetic'}
          onPreview={() => setPreviewDoc({ title: 'GENETIC_ANALYSIS_REPORT.md', content: geneticMd })}
          onCopy={() => handleCopy('genetic', geneticMd)}
          onDownload={() => downloadMd('GENETIC_ANALYSIS_REPORT.md', geneticMd)}
        />
        <ReportCard
          filename="EVAL_REPORT.md"
          desc="15-section software evaluation report: synthetic fixtures, accuracy, precision, recall, F1, confusion matrix & test-case execution table."
          disabled={false}
          copied={copiedId === 'eval'}
          onPreview={() => setPreviewDoc({ title: 'EVAL_REPORT.md', content: evalMd })}
          onCopy={() => handleCopy('eval', evalMd)}
          onDownload={() => downloadMd('EVAL_REPORT.md', evalMd)}
        />
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center">
          <div className="w-full max-w-3xl max-h-[82vh] bg-white rounded-xl border border-[#E1E7EA] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E1E7EA] bg-[#F5F7F8] flex items-center justify-between">
              <span className="font-mono font-semibold text-xs text-[#172B34]">
                {previewDoc.title}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadMd(previewDoc.title, previewDoc.content)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B716D] text-white text-xs font-medium"
                >
                  <Download className="w-3 h-3" /> Download .md
                </button>
                <button onClick={() => setPreviewDoc(null)} className="p-1 text-[#71818B] hover:text-[#172B34]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="p-5 overflow-auto text-[11px] font-mono leading-relaxed text-[#172B34] whitespace-pre-wrap flex-1">
              {previewDoc.content}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
};

const ReportCard: React.FC<{
  filename: string;
  desc: string;
  disabled: boolean;
  copied: boolean;
  onPreview: () => void;
  onCopy: () => void;
  onDownload: () => void;
}> = ({ filename, desc, disabled, copied, onPreview, onCopy, onDownload }) => (
  <div className="p-4 rounded-lg bg-[#F5F7F8] border border-[#E1E7EA] flex flex-col justify-between gap-3">
    <div className="space-y-1.5">
      <div className="inline-flex items-center gap-2 font-mono font-semibold text-xs text-[#172B34]">
        <FileCode2 className="w-4 h-4 text-[#0B716D]" />
        {filename}
      </div>
      <p className="text-[11px] text-[#71818B] leading-relaxed">{desc}</p>
    </div>
    <div className="flex flex-wrap gap-2 pt-1">
      <button
        type="button"
        disabled={disabled}
        onClick={onPreview}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D]/50 disabled:opacity-40 text-[11px] font-medium text-[#172B34]"
      >
        <Eye className="w-3 h-3" /> Preview Report
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onCopy}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D]/50 disabled:opacity-40 text-[11px] font-medium text-[#172B34]"
      >
        {copied ? <Check className="w-3 h-3 text-[#0B716D]" /> : <Copy className="w-3 h-3" />}
        {copied ? 'Copied' : 'Copy Markdown'}
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onDownload}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B716D] hover:bg-[#075451] disabled:opacity-40 text-white text-[11px] font-semibold"
      >
        <Download className="w-3 h-3" /> Download .md
      </button>
    </div>
  </div>
);
