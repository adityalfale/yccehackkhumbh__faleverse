export type ProteinRepresentation = 'cartoon' | 'stick' | 'sphere' | 'surface';

export type ProteinColorScheme = 'rainbow' | 'secondary' | 'chain' | 'element' | 'confidence';

export type StructureSourceKind =
  | 'experimentally_determined'
  | 'computational_precomputed'
  | 'user_declared_computational'
  | 'unknown_local'
  | 'educational_illustration'
  | 'live_ai_inference';

export interface ConfidenceMetadata {
  metric_name: string;
  source_api: string;
  model_version: number | null;
  model_created_date: string | null;
  global_mean_plddt: number | null;
  fraction_very_high: number | null;
  fraction_confident: number | null;
  fraction_low: number | null;
  fraction_very_low: number | null;
  organism: string | null;
}

export interface ParsedPDBMetadata {
  pdb_id: string | null;
  title: string | null;
  header_classification: string | null;
  experimental_method: string | null;
  resolution_angstrom: number | null;
  atom_count: number;
  hetatm_count: number;
  valid_coordinate_records: number;
  malformed_coordinate_records: number;
  residue_count: number;
  chains: string[];
  chain_count: number;
  helix_count: number;
  sheet_count: number;
  model_count: number;
  elements: string[];
  has_end_record: boolean;
}

export interface DemoStructureEntry {
  id: string;
  filename: string;
  protein_name: string;
  pdb_id: string | null;
  uniprot_id: string | null;
  entry_id: string | null;
  residues: number;
  experimental_method: string;
  resolution_angstrom: number | null;
  model_info: string | null;
  source_name: string;
  source_url: string;
  download_url: string;
  classification: StructureSourceKind;
  classification_label: string;
  confidence_available: boolean;
  confidence_metadata: ConfidenceMetadata | null;
  description: string;
  available: boolean;
  size_bytes: number;
  sha256?: string | null;
  parsed: ParsedPDBMetadata | null;
}

export interface PDBValidationResult {
  valid: boolean;
  filename: string;
  size_bytes: number;
  sha256?: string | null;
  matched_demo_id?: string | null;
  classification:
    | 'experimentally_determined'
    | 'computational_precomputed'
    | 'unknown_local'
    | 'invalid';
  confidence_available?: boolean;
  confidence_metadata?: ConfidenceMetadata | null;
  errors: string[];
  warnings: string[];
  metadata: ParsedPDBMetadata | null;
}

export type StructureExplorerState =
  | 'waiting'
  | 'loading'
  | 'loaded'
  | 'invalid_file'
  | 'download_error'
  | 'viewer_error';
