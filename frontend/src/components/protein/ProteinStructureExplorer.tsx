import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  ExternalLink,
  FileUp,
  Info,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ConfidenceMetadata,
  DemoStructureEntry,
  ParsedPDBMetadata,
  ProteinColorScheme,
  ProteinRepresentation,
  StructureExplorerState,
} from '../../types/protein';
import {
  fetchDemoPDBText,
  fetchDemoStructures,
  triggerPDBDownload,
  validateUploadedPDBBackend,
} from '../../services/structureApi';
import {
  computeSha256Hex,
  isExperimentalMethodDeclared,
  parsePDBMetadataClient,
  validatePDBContentClient,
} from '../../utils/pdbValidator';
import { PLDDT_BANDS, formatFractionPct } from '../../utils/proteinColoring';
import { ProteinStructureViewer } from './ProteinStructureViewer';

const REPRESENTATIONS: { id: ProteinRepresentation; label: string }[] = [
  { id: 'cartoon', label: 'Cartoon' },
  { id: 'stick', label: 'Stick' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'surface', label: 'Surface' },
];

const COLOR_SCHEMES: { id: ProteinColorScheme; label: string }[] = [
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'secondary', label: 'Secondary Structure' },
  { id: 'chain', label: 'Chain' },
  { id: 'element', label: 'Element' },
  { id: 'confidence', label: 'Confidence (pLDDT)' },
];

type ProvenanceKind =
  | 'experimentally_determined'
  | 'computational_precomputed'
  | 'user_declared_computational'
  | 'unknown_local';

interface UserDeclaredAttribution {
  isComputational: boolean;
  sourceName: string;
  modelName: string;
  notes: string;
}

const EMPTY_ATTRIBUTION: UserDeclaredAttribution = {
  isComputational: false,
  sourceName: '',
  modelName: '',
  notes: '',
};

interface LoadedStructureInfo {
  structureKey: string;
  sourceKind: ProvenanceKind;
  matchedVerifiedDemo: boolean;
  sourceBadgeLabel: string;
  proteinTitle: string | null;
  filename: string;
  sizeBytes: number;
  pdbId: string | null;
  uniprotId: string | null;
  entryId: string | null;
  modelInfo: string | null;
  sourceLabel: string | null;
  databaseUrl: string | null;
  experimentalMethod: string | null;
  resolutionAngstrom: number | null;
  confidenceAvailable: boolean;
  confidenceMetadata: ConfidenceMetadata | null;
  metadata: ParsedPDBMetadata;
  warnings: string[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function notAvail(value: string | null | undefined): string {
  const cleaned = value?.trim();
  return cleaned ? cleaned : 'Not available';
}

function badgeClass(kind: ProvenanceKind): string {
  if (kind === 'computational_precomputed') {
    return 'bg-[#EEF3FB] border-[#C9DAF4] text-[#2F5597]';
  }
  if (kind === 'experimentally_determined') {
    return 'bg-[#DDF4EE] border-[#BFE3DC] text-[#075451]';
  }
  if (kind === 'user_declared_computational') {
    return 'bg-[#FCF5E6] border-[#EFD7A7] text-[#8C5E14]';
  }
  return 'bg-white border-[#DCE3E6] text-[#5B6B73]';
}

function badgeText(kind: ProvenanceKind): string {
  if (kind === 'computational_precomputed') return 'Verified Computational';
  if (kind === 'experimentally_determined') return 'Verified Experimental';
  if (kind === 'user_declared_computational') return 'User-Declared (Unverified)';
  return 'Unknown Local Structure';
}

export const ProteinStructureExplorer: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadSeqRef = useRef(0);

  const [demoList, setDemoList] = useState<DemoStructureEntry[]>([]);
  const [selectedDemoId, setSelectedDemoId] = useState('ubiquitin');
  const [state, setState] = useState<StructureExplorerState>('waiting');
  const [pdbData, setPdbData] = useState<string | null>(null);
  const [loadedInfo, setLoadedInfo] = useState<LoadedStructureInfo | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [representation, setRepresentation] = useState<ProteinRepresentation>('cartoon');
  const [colorScheme, setColorScheme] = useState<ProteinColorScheme>('rainbow');
  const [dragActive, setDragActive] = useState(false);

  // Optional user-declared attribution for non-verified local files (never persists across file loads)
  const [attributionOpen, setAttributionOpen] = useState(false);
  const [userAttribution, setUserAttribution] =
    useState<UserDeclaredAttribution>(EMPTY_ATTRIBUTION);

  const loadDemoStructure = useCallback(
    async (demoEntry?: DemoStructureEntry, listOverride?: DemoStructureEntry[]) => {
      const seq = ++loadSeqRef.current;
      const sourceList = listOverride ?? demoList;
      const target =
        demoEntry ?? sourceList.find((d) => d.id === selectedDemoId) ?? sourceList[0] ?? null;
      const targetId = target?.id ?? selectedDemoId;

      setSelectedDemoId(targetId);
      setState('loading');
      setErrorDetails([]);
      setPdbData(null);
      setLoadedInfo(null);
      setUserAttribution(EMPTY_ATTRIBUTION);
      setAttributionOpen(false);

      try {
        const { text } = await fetchDemoPDBText(targetId);
        if (seq !== loadSeqRef.current) return;

        const filename = target?.filename ?? `${targetId}.pdb`;
        const byteSize = new Blob([text]).size;
        const parsed = parsePDBMetadataClient(text, filename);
        const validation = validatePDBContentClient(filename, text, byteSize);
        if (!validation.valid) {
          setErrorDetails(validation.errors);
          setState('invalid_file');
          return;
        }

        const isAlphaFold =
          target?.classification === 'computational_precomputed' &&
          Boolean(target?.confidence_available);

        setPdbData(text);
        setLoadedInfo({
          structureKey: `demo:${targetId}`,
          sourceKind: isAlphaFold ? 'computational_precomputed' : 'experimentally_determined',
          matchedVerifiedDemo: true,
          sourceBadgeLabel: isAlphaFold
            ? 'Verified computationally predicted structure'
            : 'Verified experimentally determined structure',
          proteinTitle: target?.protein_name ?? parsed.title,
          filename,
          sizeBytes: byteSize,
          pdbId: target?.pdb_id ?? parsed.pdb_id ?? null,
          uniprotId: target?.uniprot_id ?? null,
          entryId: target?.entry_id ?? null,
          modelInfo: target?.model_info ?? null,
          sourceLabel: target?.source_name ?? 'RCSB Protein Data Bank',
          databaseUrl: target?.source_url ?? null,
          experimentalMethod: target?.experimental_method ?? parsed.experimental_method ?? null,
          resolutionAngstrom: target?.resolution_angstrom ?? parsed.resolution_angstrom ?? null,
          confidenceAvailable: isAlphaFold,
          confidenceMetadata: isAlphaFold ? target?.confidence_metadata ?? null : null,
          metadata: parsed,
          warnings: validation.warnings,
        });

        if (isAlphaFold) {
          setColorScheme('confidence');
        } else {
          setColorScheme((prev) => (prev === 'confidence' ? 'rainbow' : prev));
        }
        setState('loaded');
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setErrorDetails([
          err instanceof Error ? err.message : 'Unable to load the demonstration PDB file.',
        ]);
        setState('download_error');
      }
    },
    [demoList, selectedDemoId],
  );

  useEffect(() => {
    let active = true;
    fetchDemoStructures().then(({ structures }) => {
      if (!active) return;
      setDemoList(structures);
      const first = structures[0];
      if (first) {
        loadDemoStructure(first, structures);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileImport = useCallback(
    async (file: File) => {
      const seq = ++loadSeqRef.current;
      // Immediately clear previous metadata/confidence state so zero stale data lingers
      setState('loading');
      setErrorDetails([]);
      setPdbData(null);
      setLoadedInfo(null);
      setUserAttribution(EMPTY_ATTRIBUTION);
      setAttributionOpen(false);
      setColorScheme((prev) => (prev === 'confidence' ? 'rainbow' : prev));

      try {
        const buffer = await file.arrayBuffer();
        const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
        if (seq !== loadSeqRef.current) return;

        const clientValidation = validatePDBContentClient(file.name, text, file.size);
        if (!clientValidation.valid || !clientValidation.metadata) {
          setErrorDetails(clientValidation.errors);
          setState('invalid_file');
          return;
        }

        const localHash = await computeSha256Hex(buffer);
        const backendValidation = await validateUploadedPDBBackend(file);
        if (seq !== loadSeqRef.current) return;

        if (backendValidation && !backendValidation.valid) {
          setErrorDetails(backendValidation.errors);
          setState('invalid_file');
          return;
        }

        const meta = backendValidation?.metadata ?? clientValidation.metadata;
        const warnings = [...(backendValidation?.warnings ?? clientValidation.warnings)];

        // Exact byte-for-byte SHA-256 match against allowlisted verified demos ONLY
        const matchedDemoId = backendValidation?.matched_demo_id ?? null;
        const matchedDemo =
          (matchedDemoId ? demoList.find((d) => d.id === matchedDemoId) : null) ??
          (localHash ? demoList.find((d) => d.sha256 && d.sha256 === localHash) : null) ??
          null;

        if (matchedDemo) {
          const isAlphaFold =
            matchedDemo.classification === 'computational_precomputed' &&
            Boolean(matchedDemo.confidence_available);

          setPdbData(text);
          setLoadedInfo({
            structureKey: `upload-verified:${matchedDemo.id}:${seq}`,
            sourceKind: isAlphaFold ? 'computational_precomputed' : 'experimentally_determined',
            matchedVerifiedDemo: true,
            sourceBadgeLabel: isAlphaFold
              ? 'Verified computationally predicted structure (exact local copy)'
              : 'Verified experimentally determined structure (exact local copy)',
            proteinTitle: matchedDemo.protein_name,
            filename: file.name,
            sizeBytes: file.size,
            pdbId: matchedDemo.pdb_id ?? meta.pdb_id ?? null,
            uniprotId: matchedDemo.uniprot_id ?? null,
            entryId: matchedDemo.entry_id ?? null,
            modelInfo: matchedDemo.model_info ?? null,
            sourceLabel: matchedDemo.source_name,
            databaseUrl: matchedDemo.source_url,
            experimentalMethod: matchedDemo.experimental_method ?? meta.experimental_method,
            resolutionAngstrom: matchedDemo.resolution_angstrom ?? meta.resolution_angstrom,
            confidenceAvailable: isAlphaFold,
            confidenceMetadata: isAlphaFold ? matchedDemo.confidence_metadata ?? null : null,
            metadata: meta,
            warnings: [
              ...warnings,
              `Exact file contents matched verified demonstration asset (${matchedDemo.entry_id ?? matchedDemo.pdb_id}) via SHA-256.`,
            ],
          });
          setColorScheme(isAlphaFold ? 'confidence' : 'rainbow');
          setState('loaded');
          return;
        }

        // Unmatched local import — strictly unknown provenance (NEVER infer AI from filename or B-factors)
        setPdbData(text);
        setLoadedInfo({
          structureKey: `upload:${file.name}:${file.size}:${seq}`,
          sourceKind: 'unknown_local',
          matchedVerifiedDemo: false,
          sourceBadgeLabel: 'Unknown local structure',
          proteinTitle: meta.title,
          filename: file.name,
          sizeBytes: file.size,
          pdbId: meta.pdb_id,
          uniprotId: null,
          entryId: null,
          modelInfo: null,
          sourceLabel: null,
          databaseUrl: null,
          experimentalMethod: meta.experimental_method,
          resolutionAngstrom: meta.resolution_angstrom,
          confidenceAvailable: false,
          confidenceMetadata: null,
          metadata: meta,
          warnings,
        });
        setState('loaded');
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setErrorDetails([
          err instanceof Error ? err.message : 'Unable to read the selected local file.',
        ]);
        setState('invalid_file');
      }
    },
    [demoList],
  );

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileImport(file);
  };

  const handleClear = () => {
    loadSeqRef.current += 1;
    setPdbData(null);
    setLoadedInfo(null);
    setErrorDetails([]);
    setUserAttribution(EMPTY_ATTRIBUTION);
    setAttributionOpen(false);
    setColorScheme((prev) => (prev === 'confidence' ? 'rainbow' : prev));
    setState('waiting');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleViewerError = useCallback((message: string) => {
    setErrorDetails([message]);
    setState('viewer_error');
  }, []);

  const handleDownload = () => {
    if (!pdbData || !loadedInfo) return;
    triggerPDBDownload(loadedInfo.filename, pdbData);
  };

  // Derive effective display metadata combining verified vs optional user-declared fields
  const isUnverifiedLocal = Boolean(loadedInfo && !loadedInfo.matchedVerifiedDemo);
  const declaredExperimental = Boolean(
    loadedInfo &&
      isUnverifiedLocal &&
      isExperimentalMethodDeclared(loadedInfo.experimentalMethod),
  );
  const isExperimentallyDetermined = Boolean(
    loadedInfo &&
      (loadedInfo.sourceKind === 'experimentally_determined' || declaredExperimental),
  );

  const effectiveSourceKind: ProvenanceKind =
    isUnverifiedLocal && userAttribution.isComputational
      ? 'user_declared_computational'
      : loadedInfo?.sourceKind ?? 'unknown_local';
  const effectiveModelInfo =
    loadedInfo?.matchedVerifiedDemo
      ? loadedInfo.modelInfo
      : userAttribution.modelName.trim() || null;
  const effectiveSourceLabel =
    loadedInfo?.matchedVerifiedDemo
      ? loadedInfo.sourceLabel
      : userAttribution.sourceName.trim() || null;

  // Source verification status remains strictly separate from file-declared method
  const verificationStatusLabel = loadedInfo?.matchedVerifiedDemo
    ? badgeText(effectiveSourceKind)
    : effectiveSourceKind === 'user_declared_computational'
      ? 'User-Declared (Unverified)'
      : 'Unverified local source';

  // Strict rule: pLDDT Confidence coloring ONLY when provenance of confidence values is verified
  const confidenceAllowed = Boolean(loadedInfo?.confidenceAvailable);
  const confMeta = loadedInfo?.confidenceMetadata ?? null;
  const primaryIdentifier =
    loadedInfo?.pdbId ?? loadedInfo?.uniprotId ?? loadedInfo?.entryId ?? null;

  return (
    <section
      id="ga-protein-explorer"
      aria-labelledby="protein-explorer-heading"
      className="rounded-xl bg-white border border-[#E1E7EA] p-5 sm:p-6 space-y-5 scroll-mt-20"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EEF2F3] pb-4">
        <div className="space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#0B716D]">
            Protein Structure Data · Separate from Synthetic Analysis Workflow
          </div>
          <h3
            id="protein-explorer-heading"
            className="font-heading font-bold text-xl text-[#172B34]"
          >
            Protein Structure Explorer
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {loadedInfo && state === 'loaded' && (
            <>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E1E7EA] hover:border-[#0B716D] text-[#172B34] font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#0B716D]" />
                Download PDB
              </button>
              {loadedInfo.databaseUrl && (
                <a
                  href={loadedInfo.databaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white font-semibold transition-colors"
                >
                  {loadedInfo.sourceKind === 'computational_precomputed'
                    ? 'AlphaFold Entry'
                    : 'RCSB Record'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Responsive Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-3 min-w-0">
          {/* Demo Switcher + Visualization Controls */}
          <div className="rounded-lg bg-[#F8FAFB] border border-[#E1E7EA] p-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase text-[#64747D] shrink-0">
                Demos:
              </span>
              {demoList.map((demo) => {
                const isActive =
                  loadedInfo?.structureKey === `demo:${demo.id}` && state === 'loaded';
                return (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => loadDemoStructure(demo)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0B716D] border-[#0B716D] text-white'
                        : 'bg-white border-[#DCE3E6] text-[#172B34] hover:border-[#0B716D]'
                    }`}
                  >
                    {demo.pdb_id
                      ? `${demo.pdb_id} · ${demo.protein_name}`
                      : `${demo.uniprot_id} · ${demo.protein_name}`}
                    <span
                      className={`ml-1.5 font-mono text-[9.5px] ${
                        isActive ? 'text-[#DDF4EE]' : 'text-[#64747D]'
                      }`}
                    >
                      {demo.classification === 'computational_precomputed'
                        ? 'AlphaFold'
                        : 'Experimental'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6ECEE]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase text-[#64747D] mr-0.5">
                  Style:
                </span>
                {REPRESENTATIONS.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    disabled={state !== 'loaded'}
                    onClick={() => setRepresentation(rep.id)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors disabled:opacity-45 ${
                      representation === rep.id
                        ? 'bg-[#0B716D] border-[#0B716D] text-white'
                        : 'bg-white border-[#DCE3E6] text-[#374852] hover:border-[#0B716D]'
                    }`}
                  >
                    {rep.label}
                  </button>
                ))}
              </div>

              <div
                className="flex items-center gap-1.5"
                title={
                  !confidenceAllowed
                    ? 'Confidence (pLDDT) coloring is enabled only when confidence value provenance is verified.'
                    : 'Choose molecular color representation.'
                }
              >
                <label
                  htmlFor="protein-color-select"
                  className="font-mono text-[10px] uppercase text-[#64747D]"
                >
                  Color:
                </label>
                <select
                  id="protein-color-select"
                  value={
                    colorScheme === 'confidence' && !confidenceAllowed ? 'rainbow' : colorScheme
                  }
                  disabled={state !== 'loaded'}
                  onChange={(e) => setColorScheme(e.target.value as ProteinColorScheme)}
                  className="px-2.5 py-1 rounded border border-[#DCE3E6] bg-white text-[11px] text-[#172B34] disabled:opacity-45"
                >
                  {COLOR_SCHEMES.map((cs) => (
                    <option
                      key={cs.id}
                      value={cs.id}
                      disabled={cs.id === 'confidence' && !confidenceAllowed}
                    >
                      {cs.label}
                      {cs.id === 'confidence' && !confidenceAllowed
                        ? ' (verified provenance required)'
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <ProteinStructureViewer
            pdbData={pdbData}
            structureKey={loadedInfo?.structureKey ?? null}
            representation={representation}
            colorScheme={colorScheme}
            confidenceAllowed={confidenceAllowed}
            onViewerError={handleViewerError}
          />

          {/* Accessible AlphaFold pLDDT Confidence Legend underneath viewer */}
          {state === 'loaded' && confidenceAllowed && (
            <div
              role="region"
              aria-label="AlphaFold pLDDT confidence color legend"
              className="rounded-lg border border-[#DCE5E7] bg-[#F8FAFB] px-3.5 py-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#172B34] font-semibold">
                  pLDDT Confidence Legend
                </span>
                <span className="text-[10.5px] text-[#64747D]">
                  Confidence estimates local reliability and is <strong>not</strong> equivalent to
                  experimental accuracy.
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PLDDT_BANDS.map((band) => (
                  <div
                    key={band.id}
                    className="flex items-center gap-2 rounded border border-[#E1E7EA] bg-white px-2.5 py-1.5"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/10"
                      style={{ backgroundColor: band.hex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-semibold text-[#172B34]">{band.label}</div>
                      <div className="text-[10px] font-mono text-[#64747D]">{band.range}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Loading & Error Feedback */}
          {state === 'loading' && (
            <div className="flex items-center gap-2 rounded-md border border-[#DDE7E8] bg-[#F4F9F9] px-3 py-2 text-xs text-[#36545B]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B716D]" />
              <span>Loading and validating PDB coordinates...</span>
            </div>
          )}

          {(state === 'invalid_file' || state === 'download_error' || state === 'viewer_error') && (
            <div
              role="alert"
              className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[#ECC2C2] bg-[#FBECEC] px-3.5 py-2.5 text-xs text-[#8E2A2A]"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold">
                    {state === 'invalid_file'
                      ? 'Invalid PDB File'
                      : state === 'download_error'
                        ? 'Structure Load Failed'
                        : 'Viewer Initialization Error'}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {errorDetails.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadDemoStructure(demoList[0])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#E1B4B4] text-[#8E2A2A] text-[11px] font-medium shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Load 1UBQ Demo
              </button>
            </div>
          )}

          {loadedInfo && loadedInfo.warnings.length > 0 && state === 'loaded' && (
            <div className="rounded-md border border-[#EFD7A7] bg-[#FCF5E6] px-3.5 py-2 text-[11px] text-[#7C5312] space-y-0.5">
              {loadedInfo.warnings.map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>
          )}
        </div>

        {/* Universal Side Column: Structure Confidence & Metadata + Local Import */}
        <div className="xl:col-span-4 space-y-4 min-w-0">
          {/* UNIVERSAL "Structure Confidence & Metadata" PANEL (always visible for ANY valid loaded structure) */}
          <div
            data-testid="structure-confidence-metadata-panel"
            className="rounded-lg border border-[#E1E7EA] bg-[#F8FAFB] p-4 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#0B716D] font-semibold flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                Structure Confidence &amp; Metadata
              </span>
              {state === 'loaded' && loadedInfo && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border ${badgeClass(effectiveSourceKind)}`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {verificationStatusLabel}
                </span>
              )}
            </div>

            {state === 'loaded' && loadedInfo ? (
              <>
                <dl className="divide-y divide-[#E6ECEE] text-[11.5px]">
                  <MetaRow label="File Name" value={loadedInfo.filename} mono />
                  <MetaRow label="File Size" value={formatBytes(loadedInfo.sizeBytes)} mono />
                  <MetaRow label="Protein Title" value={notAvail(loadedInfo.proteinTitle)} />
                  <MetaRow
                    label="Structure ID"
                    value={notAvail(primaryIdentifier)}
                    mono
                  />
                  {loadedInfo.uniprotId && loadedInfo.pdbId !== loadedInfo.uniprotId && (
                    <MetaRow label="UniProt ID" value={loadedInfo.uniprotId} mono />
                  )}
                  <MetaRow
                    label="Residues"
                    value={String(loadedInfo.metadata.residue_count)}
                    mono
                  />
                  <MetaRow
                    label="Atoms"
                    value={`${loadedInfo.metadata.atom_count} ATOM${loadedInfo.metadata.hetatm_count > 0 ? ` · ${loadedInfo.metadata.hetatm_count} HETATM` : ''}`}
                    mono
                  />
                  <MetaRow
                    label="Chains"
                    value={`${loadedInfo.metadata.chain_count} (${loadedInfo.metadata.chains.join(', ') || 'None'})`}
                    mono
                  />
                  <MetaRow
                    label="Method"
                    value={
                      declaredExperimental
                        ? 'Experimentally determined (declared in file)'
                        : notAvail(loadedInfo.experimentalMethod)
                    }
                  />
                  {declaredExperimental && loadedInfo.experimentalMethod && (
                    <MetaRow label="Declared EXPDTA" value={loadedInfo.experimentalMethod} mono />
                  )}
                  <MetaRow
                    label="Resolution"
                    value={
                      loadedInfo.resolutionAngstrom !== null
                        ? `${loadedInfo.resolutionAngstrom} Å`
                        : 'Not available'
                    }
                    mono
                  />
                  <MetaRow
                    label={loadedInfo.matchedVerifiedDemo ? 'Model Info' : 'Declared Model'}
                    value={notAvail(effectiveModelInfo)}
                  />
                  <MetaRow
                    label={loadedInfo.matchedVerifiedDemo ? 'Source' : 'Declared Source'}
                    value={notAvail(effectiveSourceLabel)}
                  />
                  <MetaRow
                    label="Provenance"
                    value={verificationStatusLabel}
                  />
                  {isUnverifiedLocal && userAttribution.notes.trim() && (
                    <MetaRow label="Declared Note" value={userAttribution.notes.trim()} />
                  )}
                </dl>

                {/* Confidence Sub-Section — ALWAYS shown inside panel, never hides panel */}
                <div className="pt-2.5 border-t border-[#DDE4E7] space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#172B34] font-semibold">
                    <Info className="w-3.5 h-3.5 text-[#0B716D]" />
                    Confidence (pLDDT)
                  </div>

                  {confidenceAllowed && confMeta ? (
                    <div className="rounded-md border border-[#C9DAF4] bg-[#F5F9FF] p-3 space-y-1.5">
                      <dl className="divide-y divide-[#DFE8F5] text-[11px]">
                        <MetaRow
                          label="Model Date"
                          value={notAvail(confMeta.model_created_date)}
                          mono
                        />
                        <MetaRow
                          label="Mean pLDDT"
                          value={
                            typeof confMeta.global_mean_plddt === 'number'
                              ? confMeta.global_mean_plddt.toFixed(2)
                              : 'Not available'
                          }
                          mono
                        />
                        <MetaRow
                          label="Very high (> 90)"
                          value={formatFractionPct(confMeta.fraction_very_high)}
                          mono
                        />
                        <MetaRow
                          label="Confident (70–90)"
                          value={formatFractionPct(confMeta.fraction_confident)}
                          mono
                        />
                        <MetaRow
                          label="Low (50–70)"
                          value={formatFractionPct(confMeta.fraction_low)}
                          mono
                        />
                        <MetaRow
                          label="Very low (≤ 50)"
                          value={formatFractionPct(confMeta.fraction_very_low)}
                          mono
                        />
                      </dl>
                      <p className="text-[10px] text-[#4B5D67] leading-relaxed pt-1">
                        Published AlphaFold DB estimate of local backbone reliability—not
                        equivalent to experimental accuracy.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-md border border-[#E1E7EA] bg-white px-3 py-2.5 text-[11px] text-[#5B6B73] leading-relaxed">
                      <div className="font-medium text-[#172B34]">
                        {isExperimentallyDetermined
                          ? 'pLDDT is not applicable to experimentally determined structures.'
                          : 'Confidence information is unavailable for this structure.'}
                      </div>
                      <p className="text-[10.5px] mt-0.5">
                        {isExperimentallyDetermined
                          ? 'Experimental B-factors represent crystallographic or atomic displacement factors, not prediction confidence. BioScope never calculates pLDDT from experimental B-factors.'
                          : 'Provenance of per-residue confidence values is not verified. BioScope never infers AI prediction status from filename or B-factor range.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Optional User-Declared Attribution (ONLY for non-verified local imports) */}
                {isUnverifiedLocal && (
                  <div className="pt-2 border-t border-[#DDE4E7]">
                    <button
                      type="button"
                      onClick={() => setAttributionOpen((v) => !v)}
                      className="w-full flex items-center justify-between text-[11px] font-medium text-[#0B716D] hover:text-[#075451]"
                    >
                      <span>Add optional source attribution (unverified)</span>
                      {attributionOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {attributionOpen && (
                      <div className="mt-2.5 space-y-2 text-[11px] rounded-md border border-[#E6ECEE] bg-white p-3">
                        <label className="flex items-center gap-2 text-[#374852] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={userAttribution.isComputational}
                            onChange={(e) =>
                              setUserAttribution((prev) => ({
                                ...prev,
                                isComputational: e.target.checked,
                              }))
                            }
                            className="accent-[#0B716D]"
                          />
                          <span>Mark as user-declared computational structure</span>
                        </label>
                        <input
                          type="text"
                          value={userAttribution.sourceName}
                          onChange={(e) =>
                            setUserAttribution((prev) => ({ ...prev, sourceName: e.target.value }))
                          }
                          placeholder="Declared source (e.g., internal Colab run)"
                          className="w-full px-2.5 py-1.5 rounded border border-[#DCE3E6] text-[11px]"
                        />
                        <input
                          type="text"
                          value={userAttribution.modelName}
                          onChange={(e) =>
                            setUserAttribution((prev) => ({ ...prev, modelName: e.target.value }))
                          }
                          placeholder="Declared model name (e.g., ESMFold, AlphaFold2)"
                          className="w-full px-2.5 py-1.5 rounded border border-[#DCE3E6] text-[11px]"
                        />
                        <input
                          type="text"
                          value={userAttribution.notes}
                          onChange={(e) =>
                            setUserAttribution((prev) => ({ ...prev, notes: e.target.value }))
                          }
                          placeholder="Optional provenance note"
                          className="w-full px-2.5 py-1.5 rounded border border-[#DCE3E6] text-[11px]"
                        />
                        <p className="text-[10px] text-[#71818B] leading-snug">
                          User-declared fields are displayed as <strong>unverified</strong> and do
                          not enable pLDDT confidence coloring.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-[11px] text-[#71818B]">
                {state === 'loading'
                  ? 'Parsing PDB structural records...'
                  : 'No structure loaded. Select a demonstration structure or import a local PDB file.'}
              </p>
            )}
          </div>

          {/* Local PDB Import */}
          <div className="rounded-lg border border-[#E1E7EA] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#172B34] font-semibold">
                Import Local PDB
              </span>
              {(pdbData || state === 'invalid_file') && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 text-[10.5px] text-[#71818B] hover:text-[#C95252]"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-md border border-dashed p-3.5 text-center space-y-1.5 transition-colors ${
                dragActive ? 'border-[#0B716D] bg-[#F4FBF8]' : 'border-[#CBD5DA] bg-[#FAFBFB]'
              }`}
            >
              <FileUp className="w-4 h-4 mx-auto text-[#0B716D]" />
              <div className="text-[11px] text-[#374852]">
                Drop <span className="font-mono">.pdb</span> /{' '}
                <span className="font-mono">.ent</span> (max 10 MB)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdb,.ent"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileImport(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1 rounded bg-white border border-[#DCE3E6] hover:border-[#0B716D] text-[#172B34] text-[11px] font-medium"
              >
                Browse Files
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const MetaRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="py-1.5 flex items-start justify-between gap-3">
    <dt className="text-[#64747D] shrink-0">{label}</dt>
    <dd
      className={`text-[#172B34] text-right break-words min-w-0 ${
        mono ? 'font-mono text-[11px]' : 'font-medium'
      }`}
    >
      {value}
    </dd>
  </div>
);
