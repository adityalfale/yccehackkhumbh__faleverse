import { DemoStructureEntry, PDBValidationResult } from '../types/protein';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const STATIC_DEMO_STRUCTURES_FALLBACK: DemoStructureEntry[] = [
  {
    id: 'ubiquitin',
    filename: 'ubiquitin.pdb',
    protein_name: 'Human ubiquitin',
    pdb_id: '1UBQ',
    uniprot_id: null,
    entry_id: '1UBQ',
    residues: 76,
    experimental_method: 'X-ray diffraction',
    resolution_angstrom: 1.8,
    model_info: null,
    source_name: 'RCSB Protein Data Bank',
    source_url: 'https://www.rcsb.org/structure/1UBQ',
    download_url: 'https://files.rcsb.org/download/1UBQ.pdb',
    classification: 'experimentally_determined',
    classification_label: 'Experimentally Determined',
    confidence_available: false,
    confidence_metadata: null,
    description:
      'Experimentally determined crystal structure of human ubiquitin (PDB ID: 1UBQ), resolved at 1.8 angstroms via X-ray diffraction. B-factor values represent crystallographic temperature factors, not pLDDT confidence scores.',
    available: true,
    size_bytes: 78570,
    sha256: 'd4a6812d8951cf6594e6a0763f089e35f5a80b62acb3c117b2c5565228a7b161',
    parsed: null,
  },
  {
    id: 'lysozyme_c_p61626',
    filename: 'lysozyme_c_p61626.pdb',
    protein_name: 'Human Lysozyme C',
    pdb_id: null,
    uniprot_id: 'P61626',
    entry_id: 'AF-P61626-F1',
    residues: 148,
    experimental_method: 'Computational prediction (AlphaFold DB)',
    resolution_angstrom: null,
    model_info: 'AlphaFold Monomer v2.0 (AlphaFold DB model v6)',
    source_name: 'AlphaFold Protein Structure Database',
    source_url: 'https://alphafold.ebi.ac.uk/entry/P61626',
    download_url: 'https://alphafold.ebi.ac.uk/files/AF-P61626-F1-model_v6.pdb',
    classification: 'computational_precomputed',
    classification_label: 'Previously Computed AI Prediction',
    confidence_available: true,
    confidence_metadata: {
      metric_name: 'pLDDT',
      source_api: 'https://alphafold.ebi.ac.uk/api/prediction/P61626',
      model_version: 6,
      model_created_date: '2025-08-01',
      global_mean_plddt: 94.06,
      fraction_very_high: 0.878,
      fraction_confident: 0.02,
      fraction_low: 0.088,
      fraction_very_low: 0.014,
      organism: 'Homo sapiens',
    },
    description:
      'Previously computed AlphaFold Protein Structure Database prediction for human Lysozyme C (UniProt: P61626, Entry: AF-P61626-F1, model v6). B-factor column contains published per-residue pLDDT confidence estimates.',
    available: true,
    size_bytes: 98576,
    sha256: 'df4faa720d9b3eb72999e583d57072cc4a49429ee001b0354a73b5a6a3672e1a',
    parsed: null,
  },
];

export async function fetchDemoStructures(): Promise<{
  structures: DemoStructureEntry[];
  fromBackend: boolean;
}> {
  try {
    const resp = await fetch(`${API_BASE}/structures`);
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data?.structures) && data.structures.length > 0) {
        return { structures: data.structures as DemoStructureEntry[], fromBackend: true };
      }
    }
  } catch {
    // Graceful static fallback when backend is stopped
  }
  return { structures: STATIC_DEMO_STRUCTURES_FALLBACK, fromBackend: false };
}

export async function fetchDemoPDBText(structureId = 'ubiquitin'): Promise<{
  text: string;
  source: 'backend' | 'static';
}> {
  // Prefer backend allowlisted download endpoint first
  try {
    const resp = await fetch(`${API_BASE}/structures/${encodeURIComponent(structureId)}/download`);
    if (resp.ok) {
      const ct = resp.headers.get('content-type') || '';
      const text = await resp.text();
      if (!ct.includes('text/html') && /\n(?:ATOM|HETATM)\s/.test('\n' + text)) {
        return { text, source: 'backend' };
      }
    }
  } catch {
    // Fallback to bundled static file under frontend/public/structures/
  }

  const staticResp = await fetch(`/structures/${encodeURIComponent(structureId)}.pdb`);
  if (!staticResp.ok) {
    throw new Error(`Unable to load demonstration structure '${structureId}.pdb' (HTTP ${staticResp.status}).`);
  }
  const ct = staticResp.headers.get('content-type') || '';
  const text = await staticResp.text();
  if (ct.includes('text/html') || !/\n(?:ATOM|HETATM)\s/.test('\n' + text)) {
    throw new Error(`Demonstration asset '/structures/${structureId}.pdb' did not return valid PDB content.`);
  }
  return { text, source: 'static' };
}

export async function validateUploadedPDBBackend(
  file: File,
): Promise<PDBValidationResult | null> {
  try {
    const form = new FormData();
    form.append('file', file);
    const resp = await fetch(`${API_BASE}/structures/validate`, {
      method: 'POST',
      body: form,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as PDBValidationResult;
  } catch {
    return null;
  }
}

export function triggerPDBDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'chemical/x-pdb;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
