import { ParsedPDBMetadata, PDBValidationResult } from '../types/protein';

export const MAX_PDB_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_PDB_EXTENSIONS = ['.pdb', '.ent'];

const PDB_ID_RE = /^[0-9][A-Za-z0-9]{3}$/;
const RESOLUTION_RE = /RESOLUTION\.\s+([0-9]+(?:\.[0-9]+)?)\s+ANGSTROM/i;
const EXPERIMENTAL_METHOD_RE =
  /\b(x-?ray|diffraction|cryo-?em|electron microscopy|nmr|nuclear magnetic resonance|solution nmr|solid-?state nmr|neutron|fiber diffraction|electron crystallography)\b/i;

/**
 * Returns true when an EXPDTA header string explicitly declares an experimental
 * structure determination method (e.g., X-ray diffraction, cryo-EM, NMR).
 * Does NOT verify the authenticity or provenance of the file itself.
 */
export function isExperimentalMethodDeclared(method: string | null | undefined): boolean {
  if (!method) return false;
  return EXPERIMENTAL_METHOD_RE.test(method);
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Graceful fallback when WebCrypto is unavailable (e.g., insecure context)
  }
  return null;
}

export function parsePDBMetadataClient(
  text: string,
  _fallbackFilename = 'structure.pdb',
): ParsedPDBMetadata {
  let headerClassification = '';
  const titleParts: string[] = [];
  const expdtaParts: string[] = [];
  let resolution: number | null = null;
  let pdbId: string | null = null;

  let atomCount = 0;
  let hetatmCount = 0;
  let validCoords = 0;
  let malformedCoords = 0;
  let helixCount = 0;
  let sheetCount = 0;
  let modelCount = 0;
  let hasEnd = false;

  const chains = new Set<string>();
  const residues = new Set<string>();
  const elements = new Set<string>();

  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const rec = line.slice(0, 6).trim();
    if (rec === 'HEADER' && !headerClassification) {
      headerClassification = line.slice(10, 50).trim();
      const idField = line.slice(62, 66).trim().toUpperCase();
      if (PDB_ID_RE.test(idField)) pdbId = idField;
    } else if (rec === 'TITLE') {
      const part = line.slice(10, 80).trim();
      if (part) titleParts.push(part);
    } else if (rec === 'EXPDTA') {
      const part = line.slice(10, 79).trim();
      if (part) expdtaParts.push(part);
    } else if (rec === 'REMARK' && line.slice(6, 10).trim() === '2' && resolution === null) {
      const m = RESOLUTION_RE.exec(line);
      if (m) {
        const val = Number.parseFloat(m[1]);
        if (Number.isFinite(val)) resolution = val;
      }
    } else if (rec === 'HELIX') {
      helixCount += 1;
    } else if (rec === 'SHEET') {
      sheetCount += 1;
    } else if (rec === 'MODEL') {
      modelCount += 1;
    } else if (rec === 'END') {
      hasEnd = true;
    } else if (rec === 'ATOM' || rec === 'HETATM') {
      if (rec === 'ATOM') atomCount += 1;
      else hetatmCount += 1;

      if (line.length >= 54) {
        const x = Number.parseFloat(line.slice(30, 38));
        const y = Number.parseFloat(line.slice(38, 46));
        const z = Number.parseFloat(line.slice(46, 54));
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          validCoords += 1;
        } else {
          malformedCoords += 1;
        }
      } else {
        malformedCoords += 1;
      }

      const chain = line.length >= 22 ? line.slice(21, 22).trim() : '';
      if (chain) chains.add(chain);

      if (rec === 'ATOM' && line.length >= 27) {
        const resSeq = line.slice(22, 26).trim();
        const icode = line.slice(26, 27).trim();
        if (resSeq) residues.add(`${chain || '_'}:${resSeq}:${icode}`);
      }

      if (line.length >= 78) {
        const el = line.slice(76, 78).trim().toUpperCase();
        if (el) elements.add(el);
      }
    }
  }

  return {
    pdb_id: pdbId,
    title: titleParts.join(' ').trim() || headerClassification || null,
    header_classification: headerClassification || null,
    experimental_method: expdtaParts.join(' ').trim() || null,
    resolution_angstrom: resolution,
    atom_count: atomCount,
    hetatm_count: hetatmCount,
    valid_coordinate_records: validCoords,
    malformed_coordinate_records: malformedCoords,
    residue_count: residues.size,
    chains: Array.from(chains).sort(),
    chain_count: chains.size,
    helix_count: helixCount,
    sheet_count: sheetCount,
    model_count: atomCount + hetatmCount > 0 ? Math.max(1, modelCount) : 0,
    elements: Array.from(elements).sort(),
    has_end_record: hasEnd,
  };
}

export function validatePDBContentClient(
  filename: string,
  text: string,
  sizeBytes: number,
): PDBValidationResult {
  const safeName = filename.split(/[/\\]/).pop() || 'upload.pdb';
  const dotIdx = safeName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? safeName.slice(dotIdx).toLowerCase() : '';
  const errors: string[] = [];
  const warnings: string[] = [];

  if (sizeBytes === 0 || text.length === 0) {
    return {
      valid: false,
      filename: safeName,
      size_bytes: sizeBytes,
      classification: 'invalid',
      errors: ['File is empty (0 bytes).'],
      warnings: [],
      metadata: null,
    };
  }

  if (sizeBytes > MAX_PDB_BYTES) {
    return {
      valid: false,
      filename: safeName,
      size_bytes: sizeBytes,
      classification: 'invalid',
      errors: [`File exceeds the ${MAX_PDB_BYTES / (1024 * 1024)} MB safety limit.`],
      warnings: [],
      metadata: null,
    };
  }

  if (!ALLOWED_PDB_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      filename: safeName,
      size_bytes: sizeBytes,
      classification: 'invalid',
      errors: [
        `Unsupported extension '${ext || 'none'}'. Upload a standard .pdb or .ent text file.`,
      ],
      warnings: [],
      metadata: null,
    };
  }

  if (text.includes('\u0000')) {
    return {
      valid: false,
      filename: safeName,
      size_bytes: sizeBytes,
      classification: 'invalid',
      errors: ['File contains binary null bytes and is not a valid text PDB structure.'],
      warnings: [],
      metadata: null,
    };
  }

  const headLower = text.slice(0, 400).trimStart().toLowerCase();
  if (
    headLower.startsWith('<!doctype') ||
    headLower.startsWith('<html') ||
    headLower.startsWith('<script') ||
    headLower.startsWith('<?xml') ||
    headLower.startsWith('{') ||
    headLower.startsWith('[')
  ) {
    return {
      valid: false,
      filename: safeName,
      size_bytes: sizeBytes,
      classification: 'invalid',
      errors: ['File content appears to be HTML, XML, script, or JSON rather than PDB format.'],
      warnings: [],
      metadata: null,
    };
  }

  const metadata = parsePDBMetadataClient(text, safeName);
  const totalCoords = metadata.atom_count + metadata.hetatm_count;

  if (totalCoords === 0) {
    errors.push('No ATOM or HETATM coordinate records found in file.');
  } else if (metadata.valid_coordinate_records === 0) {
    errors.push('Coordinate lines were found, but none contained valid finite X/Y/Z values.');
  }

  if (metadata.malformed_coordinate_records > 0) {
    const ratio = metadata.malformed_coordinate_records / Math.max(1, totalCoords);
    if (ratio > 0.25) {
      errors.push(
        `${metadata.malformed_coordinate_records} malformed coordinate record(s) found; file appears corrupted.`,
      );
    } else {
      warnings.push(
        `${metadata.malformed_coordinate_records} coordinate line(s) could not be parsed cleanly.`,
      );
    }
  }

  if (!metadata.has_end_record && errors.length === 0) {
    warnings.push('No explicit END record found; rendering available valid coordinates.');
  }

  if (metadata.atom_count === 0 && metadata.hetatm_count > 0 && errors.length === 0) {
    warnings.push('File contains only HETATM records (no standard ATOM protein backbone).');
  }

  return {
    valid: errors.length === 0,
    filename: safeName,
    size_bytes: sizeBytes,
    sha256: null,
    matched_demo_id: null,
    classification: errors.length === 0 ? 'unknown_local' : 'invalid',
    confidence_available: false,
    confidence_metadata: null,
    errors,
    warnings,
    metadata: errors.length === 0 ? metadata : null,
  };
}
