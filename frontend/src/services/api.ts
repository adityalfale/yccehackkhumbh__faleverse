import { HISTORICAL_OUTBREAKS, SCIENTIFIC_GLOSSARY, WHO_FACT_SHEET, REFERENCES } from '../data/nipahData';
import { DatasetQualitySummary, EvaluationResult } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export async function checkBackendHealth(): Promise<{ online: boolean; mcpAvailable: boolean }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false, mcpAvailable: false };
    const data = await res.json();
    return { online: true, mcpAvailable: Boolean(data.mcp_ready) };
  } catch {
    return { online: false, mcpAvailable: false };
  }
}

export async function uploadFileToBackend(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/uploads/validate`);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ ok: true, data: parsed });
        } else {
          resolve({ ok: false, error: parsed.detail || 'Backend rejected file.' });
        }
      } catch {
        resolve({ ok: false, error: 'Invalid response from backend.' });
      }
    };
    xhr.onerror = () => resolve({ ok: false, error: 'Backend API unavailable (client validation active).' });
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export async function queryMCPAssistant(
  question: string,
  pageContext: string,
  summary: DatasetQualitySummary,
  evalResult: EvaluationResult,
): Promise<{ answer: string; toolUsed: string; source: string; mode: 'mcp_backend' | 'mcp_local' }> {
  // Attempt backend MCP query first
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_BASE}/mcp/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question,
        page_context: pageContext,
        dataset_summary: summary,
        evaluation_status: evalResult.label,
      }),
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      return {
        answer: data.answer,
        toolUsed: data.tool_used || 'mcp_read_only',
        source: data.source || 'BioScope FastAPI MCP Server',
        mode: 'mcp_backend',
      };
    }
  } catch {
    // Graceful deterministic local educational MCP fallback
  }

  // Deterministic local read-only educational glossary & metadata engine
  const q = question.toLowerCase();

  if (q.includes('nipah') && (q.includes('what is') || q.includes('overview') || q.includes('about'))) {
    return {
      answer: `${WHO_FACT_SHEET.virusName} (${WHO_FACT_SHEET.abbreviation}) is a ${WHO_FACT_SHEET.diseaseCategory.toLowerCase()} first identified in ${WHO_FACT_SHEET.firstIdentification} in ${WHO_FACT_SHEET.firstLocation}. Its natural reservoir is fruit bats (Pteropus genus). WHO reports an estimated case fatality rate of ${WHO_FACT_SHEET.caseFatalityRate} and a typical incubation period of 4–14 days. No licensed specific antiviral drug or vaccine is currently available; management relies on early intensive supportive care.`,
      toolUsed: 'get_verified_disease_info',
      source: WHO_FACT_SHEET.sourceUrl,
      mode: 'mcp_local',
    };
  }

  if (q.includes('encephalitis')) {
    return {
      answer: `Encephalitis is inflammation of the brain tissue. In documented Nipah disease clinical reports, acute encephalitis is a primary neurological complication and can present with headache, drowsiness, disorientation, and confusion. BioScope displays brain anatomy purely for educational illustration—it does not model pathogen-specific progression.`,
      toolUsed: 'get_clinical_context',
      source: WHO_FACT_SHEET.sourceUrl,
      mode: 'mcp_local',
    };
  }

  if (q.includes('upload') && q.includes('fail')) {
    return {
      answer: `Uploads fail when a file is empty, exceeds the 10 MB safety limit, contains malformed JSON/CSV/FASTA syntax, or uses an unsupported/unsafe extension (scripts, executables, archives, serialized ML checkpoints like .pkl/.pt/.onnx are strictly blocked). Only .json, .csv, and synthetic .fasta/.fa/.fna demonstration files are accepted.`,
      toolUsed: 'get_validation_rules',
      source: 'BioScope Upload Validator Policy',
      mode: 'mcp_local',
    };
  }

  if (q.includes('dataset') || q.includes('quality') || q.includes('summarize')) {
    if (summary.totalFiles === 0) {
      return {
        answer: `No demonstration dataset is currently loaded. Go to Upload Data to select JSON/CSV/FASTA files or click "Load Sample Dataset" to inspect real calculated quality metrics.`,
        toolUsed: 'get_dataset_metadata',
        source: 'Local Session Store',
        mode: 'mcp_local',
      };
    }
    return {
      answer: `Current dataset summary: ${summary.totalFiles} file(s) (${summary.validFiles} accepted, ${summary.invalidFiles} rejected), ${summary.totalDemoRecords} synthetic demonstration record(s), ${summary.validRecords} valid (${summary.completenessPercent}% completeness), ${summary.missingValues} missing field(s), ${summary.duplicateRecords} duplicate ID(s), and ${summary.invalidRows} invalid row(s). Status: ${summary.status.toUpperCase()}.`,
      toolUsed: 'get_dataset_metadata',
      source: 'Calculated Local Validation Metrics',
      mode: 'mcp_local',
    };
  }

  if (q.includes('graph') || q.includes('chart')) {
    return {
      answer: `Charts in BioScope show two strictly separated data types: (1) Verified historical aggregate outbreak reports from WHO/MoHFW (e.g., India 2001–2025 clusters and regional summaries—never future predictions), and (2) Calculated quality & completeness metrics from your uploaded synthetic demonstration records.`,
      toolUsed: 'explain_visualization',
      source: 'BioScope Data Integrity Policy',
      mode: 'mcp_local',
    };
  }

  if (q.includes('anatomical') || q.includes('structure') || q.includes('organ') || q.includes('lung') || q.includes('brain')) {
    return {
      answer: `The Interactive Explorer highlights the brain and both lungs with a slow clinical pulse to indicate documented neurological (encephalitis) and respiratory complications associated with Nipah disease. Remaining organs stay in natural anatomical colors. These illustrations are educational and do not represent organ-targeting probabilities or predictions.`,
      toolUsed: 'get_anatomy_annotation',
      source: 'BioScope Interactive Explorer Metadata',
      mode: 'mcp_local',
    };
  }

  // Match glossary terms
  const hit = SCIENTIFIC_GLOSSARY.find(
    (g) => q.includes(g.term.toLowerCase()) || q.includes(g.id.replace('-', ' ')),
  );
  if (hit) {
    return {
      answer: `${hit.term} (${hit.category}): ${hit.definition} — ${hit.teachingExample}`,
      toolUsed: 'get_glossary_definition',
      source: 'BioScope Read-Only Scientific Glossary',
      mode: 'mcp_local',
    };
  }

  if (q.includes('reference') || q.includes('source')) {
    return {
      answer: `Primary sources: ${REFERENCES.map((r) => `${r.title} (${r.date})`).join('; ')}.`,
      toolUsed: 'get_source_references',
      source: 'BioScope Reference Registry',
      mode: 'mcp_local',
    };
  }

  if (q.includes('outbreak') || q.includes('india') || q.includes('kerala') || q.includes('history')) {
    const indiaCount = HISTORICAL_OUTBREAKS.filter((o) => o.country === 'India').length;
    return {
      answer: `BioScope tracks ${HISTORICAL_OUTBREAKS.length} selected historical outbreak markers (including ${indiaCount} documented India clusters across West Bengal and Kerala from 2001–2025). Open Data Analysis → Historical Analysis to filter by year or region.`,
      toolUsed: 'get_historical_summary',
      source: WHO_FACT_SHEET.sourceUrl,
      mode: 'mcp_local',
    };
  }

  return {
    answer: `You are currently viewing "${pageContext}". Ask about Nipah virus facts, encephalitis, antibodies, protein structure, mutations, temporal holdout, AUROC, dataset quality, uploaded validation errors, or active charts. (Running in deterministic local read-only glossary mode; external LLM API is not required.)`,
    toolUsed: 'list_capabilities',
    source: 'BioScope Local MCP Fallback',
    mode: 'mcp_local',
  };
}

export async function runBackendSyntheticEval(): Promise<{
  ok: boolean;
  result?: EvaluationResult;
  error?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/evaluation/synthetic-demo`, { method: 'POST' });
    if (!res.ok) return { ok: false, error: 'Backend evaluation endpoint returned error.' };
    const data = await res.json();
    return {
      ok: true,
      result: {
        evaluated: true,
        label: 'Synthetic Non-Biological Demo',
        method: data.method,
        auroc: data.auroc,
        recall: data.recall,
        precision: data.precision,
        f1: data.f1,
        randomBaseline: data.random_baseline,
        sampleSize: data.sample_size,
        disclaimer: data.disclaimer,
        computedAt: data.computed_at,
      },
    };
  } catch {
    return { ok: false, error: 'Backend offline — computing locally.' };
  }
}

export function computeLocalSyntheticEval(): EvaluationResult {
  // Deterministic non-biological synthetic binary classification (e.g., shape A vs shape B length threshold)
  const rngSeed = [12, 18, 25, 31, 40, 44, 52, 58, 63, 70, 74, 81, 88, 92, 95, 102];
  const samples = rngSeed.map((x, idx) => ({
    x,
    yTrue: x >= 55 ? 1 : 0,
    // Simple deterministic score with mild realistic overlap on borderline points
    score: Math.max(
      0.02,
      Math.min(
        0.98,
        (x - 20) / 80 + (idx === 6 ? -0.24 : idx === 8 ? 0.14 : idx === 5 ? 0.34 : idx === 9 ? -0.28 : 0),
      ),
    ),
  }));
  const threshold = 0.5;
  let tp = 0, fp = 0, fn = 0;
  for (const s of samples) {
    const pred = s.score >= threshold ? 1 : 0;
    if (pred === 1 && s.yTrue === 1) tp++;
    if (pred === 1 && s.yTrue === 0) fp++;
    if (pred === 0 && s.yTrue === 1) fn++;
  }
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Exact Mann-Whitney U AUROC computation
  const pos = samples.filter((s) => s.yTrue === 1).map((s) => s.score);
  const neg = samples.filter((s) => s.yTrue === 0).map((s) => s.score);
  let wins = 0;
  for (const p of pos) {
    for (const n of neg) {
      if (p > n) wins += 1;
      else if (p === n) wins += 0.5;
    }
  }
  const auroc = pos.length * neg.length > 0 ? wins / (pos.length * neg.length) : 0.5;

  return {
    evaluated: true,
    label: 'Synthetic Non-Biological Demo',
    method: 'Deterministic 1D threshold classifier on 16 synthetic non-biological numeric points (temporal split illustration)',
    auroc: Number(auroc.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    precision: Number(precision.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    randomBaseline: 0.5,
    sampleSize: samples.length,
    disclaimer:
      'These metrics are genuinely calculated from a fictional non-biological numeric dataset solely to teach AUROC, Recall, Precision, and F1. They have zero relation to Nipah virus biology or predictions.',
    computedAt: new Date().toISOString(),
  };
}
