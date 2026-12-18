import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FolderOpen,
  Database,
  Trash2,
  RefreshCw,
  FileJson,
  FileSpreadsheet,
  FileCode2,
  FileWarning,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ShieldCheck,
  Eye,
  X,
} from 'lucide-react';
import { useDatasetStore } from '../stores/useDatasetStore';
import { formatBytes, validateAndParseFile } from '../utils/fileValidation';
import { uploadFileToBackend } from '../services/api';
import { UploadedFileItem } from '../types';

export const UploadData: React.FC = () => {
  const navigate = useNavigate();
  const { files, addFiles, updateFile, removeFile, replaceFile, clearAll, loadSampleDataset, getSummary } =
    useDatasetStore();
  const summary = getSummary();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previewItem, setPreviewItem] = useState<UploadedFileItem | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const processFileList = async (list: FileList | File[], replaceTargetId?: string) => {
    const arr = Array.from(list);
    if (arr.length === 0) return;
    setIsProcessing(true);

    const existingIds = new Set(
      files
        .filter((f) => f.id !== replaceTargetId)
        .flatMap((f) => f.records.map((r) => r.record_id)),
    );

    const validatedBatch: UploadedFileItem[] = [];
    for (const file of arr) {
      const parsed = await validateAndParseFile(file, existingIds);
      // Track newly seen IDs inside same upload batch for duplicate detection
      parsed.records.forEach((r) => existingIds.add(r.record_id));
      if (parsed.validationStatus !== 'invalid') {
        parsed.uploadProgress = 35;
      }
      validatedBatch.push(parsed);
    }

    if (replaceTargetId && validatedBatch[0]) {
      replaceFile(replaceTargetId, validatedBatch[0]);
      setReplacingId(null);
    } else {
      addFiles(validatedBatch);
    }

    // Attempt backend validation sync with real XHR progress; graceful local completion if offline
    for (let i = 0; i < arr.length; i++) {
      const item = validatedBatch[i];
      const file = arr[i];
      if (!item || item.validationStatus === 'invalid') continue;
      await uploadFileToBackend(file, (pct) => {
        updateFile(item.id, { uploadProgress: Math.max(35, pct) });
      });
      updateFile(item.id, { uploadProgress: 100 });
    }

    setIsProcessing(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      processFileList(e.dataTransfer.files);
    }
  };

  const canContinue = summary.totalDemoRecords > 0 && summary.validFiles > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
            Page 02 · Untrusted Demonstration Data Intake
          </div>
          <h2 className="font-heading font-bold text-2xl text-ink mt-0.5">Upload Data</h2>
          <p className="text-xs text-muted mt-1 max-w-2xl">
            Add JSON, CSV aggregate records, or synthetic FASTA demonstration files. Previously
            selected files are preserved when adding more. Files are validated strictly as untrusted
            data and are never executed.
          </p>
        </div>

        <button
          onClick={loadSampleDataset}
          className="px-4 py-2 rounded border border-accent/30 bg-accent-subtle text-accent hover:bg-accent hover:text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Database className="w-3.5 h-3.5" />
          Load Sample Dataset
        </button>
      </div>

      {/* Security Notice */}
      <div className="p-3.5 rounded-lg bg-surface border border-line flex items-start gap-2.5 text-xs text-muted">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <span>
          Security policy: executables, scripts (<code>.py</code>, <code>.js</code>, <code>.sh</code>),
          archives, and serialized ML checkpoints (<code>.pkl</code>, <code>.pt</code>, <code>.onnx</code>,
          <code>.safetensors</code>) are rejected immediately. Maximum file size: 10 MB per file.
        </span>
      </div>

      {/* Dropzone & Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
          dragActive ? 'border-accent bg-accent-subtle/60' : 'border-line bg-surface'
        }`}
      >
        <div className="w-11 h-11 rounded-lg bg-accent-subtle text-accent flex items-center justify-center mx-auto mb-3">
          <UploadCloud className="w-5 h-5" />
        </div>
        <h3 className="font-heading font-semibold text-base text-ink">
          Drop demonstration files or select folders
        </h3>
        <p className="text-xs text-muted mt-1">
          Accepts <code>.json</code>, <code>.csv</code>, and synthetic <code>.fasta</code> / <code>.fa</code> / <code>.fna</code>
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Upload Files
          </button>
          <button
            onClick={() => folderInputRef.current?.click()}
            disabled={isProcessing}
            className="px-4 py-2 rounded bg-surface border border-line hover:border-accent/40 text-ink text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-accent" />
            Upload Folder
          </button>
        </div>

        {/* Hidden Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) processFileList(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory is supported on Chromium/Safari
          webkitdirectory=""
          directory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files) processFileList(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && replacingId) processFileList(e.target.files, replacingId);
            e.target.value = '';
          }}
        />
      </div>

      {/* Calculated Data Quality Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-line border border-line rounded-lg overflow-hidden">
        <MetricCell label="Total Files" value={summary.totalFiles} />
        <MetricCell label="Demo Records" value={summary.totalDemoRecords} />
        <MetricCell label="Missing Values" value={summary.missingValues} warn={summary.missingValues > 0} />
        <MetricCell label="Duplicates" value={summary.duplicateRecords} warn={summary.duplicateRecords > 0} />
        <MetricCell label="Invalid Rows" value={summary.invalidRows} bad={summary.invalidRows > 0} />
        <MetricCell
          label="Status"
          value={summary.status.toUpperCase()}
          accent={summary.status === 'validated'}
          warn={summary.status === 'warnings'}
          bad={summary.status === 'failed'}
        />
      </div>

      {/* File Table */}
      <div className="bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-line bg-canvas flex items-center justify-between">
          <h3 className="font-heading font-semibold text-sm text-ink">
            Selected Files ({files.length})
          </h3>
          {files.length > 0 && (
            <button onClick={clearAll} className="text-[11px] font-mono text-muted hover:text-clinical">
              Clear all
            </button>
          )}
        </div>

        {files.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted">
            No files selected yet. Upload JSON, CSV, or synthetic FASTA files, or click{' '}
            <button onClick={loadSampleDataset} className="text-accent font-semibold hover:underline">
              Load Sample Dataset
            </button>
            .
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="bg-canvas/70 text-[10px] font-mono uppercase text-muted border-b border-line">
                <tr>
                  <th className="px-4 py-2.5">File Name</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">Records</th>
                  <th className="px-4 py-2.5">Validation Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {files.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <FileIcon type={item.type} />
                        <div>
                          <div className="font-medium text-ink">{item.name}</div>
                          <div className="text-[10px] text-muted mt-0.5 max-w-md truncate">
                            {item.validationMessages[0]}
                          </div>
                          {item.uploadProgress < 100 && (
                            <div className="mt-1 w-36 h-1 bg-line rounded overflow-hidden">
                              <div
                                className="h-full bg-accent transition-[width]"
                                style={{ width: `${item.uploadProgress}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono uppercase text-[11px] text-muted">{item.type}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">{formatBytes(item.size)}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink">{item.recordCount}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.validationStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setPreviewItem(item)}
                          className="p-1.5 rounded text-muted hover:text-accent hover:bg-accent-subtle"
                          title="Preview file"
                          aria-label={`Preview ${item.name}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setReplacingId(item.id);
                            replaceInputRef.current?.click();
                          }}
                          className="p-1.5 rounded text-muted hover:text-ink hover:bg-canvas"
                          title="Replace file"
                          aria-label={`Replace ${item.name}`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeFile(item.id)}
                          className="p-1.5 rounded text-muted hover:text-clinical hover:bg-clinical-subtle"
                          title="Remove file"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Continue Action */}
      <div className="flex justify-end">
        <button
          disabled={!canContinue}
          onClick={() => navigate('/analysis')}
          className="px-5 py-2.5 rounded bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
        >
          CONTINUE TO ANALYSIS
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-surface border border-line rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between bg-canvas">
              <div>
                <h3 className="font-heading font-semibold text-sm text-ink">{previewItem.name}</h3>
                <div className="text-[10px] font-mono text-muted">
                  {previewItem.type.toUpperCase()} · {formatBytes(previewItem.size)} · {previewItem.recordCount} records
                </div>
              </div>
              <button onClick={() => setPreviewItem(null)} className="p-1 rounded text-muted hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <ul className="space-y-1 text-xs text-muted">
                {previewItem.validationMessages.map((m, i) => (
                  <li key={i}>• {m}</li>
                ))}
              </ul>
              <pre className="p-3 rounded bg-immerse-bg text-slate-200 font-mono text-[11px] overflow-auto max-h-64 whitespace-pre-wrap">
                {previewItem.previewText || '(No text preview available)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MetricCell: React.FC<{
  label: string;
  value: string | number;
  accent?: boolean;
  warn?: boolean;
  bad?: boolean;
}> = ({ label, value, accent, warn, bad }) => (
  <div className="bg-surface p-3.5">
    <div className="text-[10px] font-mono uppercase text-muted">{label}</div>
    <div
      className={`mt-1 font-mono font-semibold text-base ${
        bad ? 'text-clinical' : warn ? 'text-amber-700' : accent ? 'text-accent' : 'text-ink'
      }`}
    >
      {value}
    </div>
  </div>
);

const FileIcon: React.FC<{ type: UploadedFileItem['type'] }> = ({ type }) => {
  if (type === 'json') return <FileJson className="w-4 h-4 text-accent shrink-0" />;
  if (type === 'csv') return <FileSpreadsheet className="w-4 h-4 text-accent-secondary shrink-0" />;
  if (type === 'fasta') return <FileCode2 className="w-4 h-4 text-ink shrink-0" />;
  return <FileWarning className="w-4 h-4 text-clinical shrink-0" />;
};

const StatusBadge: React.FC<{ status: UploadedFileItem['validationStatus'] }> = ({ status }) => {
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-subtle text-accent text-[10px] font-mono uppercase">
        <CheckCircle2 className="w-3 h-3" /> Valid
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-mono uppercase">
        <AlertTriangle className="w-3 h-3" /> Flagged
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-clinical-subtle text-clinical text-[10px] font-mono uppercase">
      <XCircle className="w-3 h-3" /> Rejected
    </span>
  );
};
