import { describe, expect, it } from 'vitest';
import ubiquitinText from '../../public/structures/ubiquitin.pdb?raw';
import lysozymeText from '../../public/structures/lysozyme_c_p61626.pdb?raw';
import {
  isExperimentalMethodDeclared,
  parsePDBMetadataClient,
  validatePDBContentClient,
} from './pdbValidator';

describe('pdbValidator', () => {
  it('validates and parses the real RCSB 1UBQ human ubiquitin structure', () => {
    const byteLen = new TextEncoder().encode(ubiquitinText).byteLength;
    const result = validatePDBContentClient('ubiquitin.pdb', ubiquitinText, byteLen);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.classification).toBe('unknown_local');
    expect(result.confidence_available).toBe(false);
    expect(result.metadata).not.toBeNull();
    expect(result.metadata?.pdb_id).toBe('1UBQ');
    expect(result.metadata?.residue_count).toBe(76);
    expect(result.metadata?.atom_count).toBe(602);
    expect(result.metadata?.hetatm_count).toBe(58);
    expect(result.metadata?.resolution_angstrom).toBe(1.8);
    expect(result.metadata?.chains).toEqual(['A']);
    expect(result.metadata?.has_end_record).toBe(true);
  });

  it('parses human Lysozyme C (P61626) coordinates without inferring AI provenance on upload', () => {
    const byteLen = new TextEncoder().encode(lysozymeText).byteLength;
    const result = validatePDBContentClient('lysozyme_c_p61626.pdb', lysozymeText, byteLen);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    // Unknown provenance on direct file upload without SHA-256 registry match
    expect(result.classification).toBe('unknown_local');
    expect(result.confidence_available).toBe(false);
    expect(result.metadata?.residue_count).toBe(148);
    expect(result.metadata?.atom_count).toBe(1157);
    expect(result.metadata?.hetatm_count).toBe(0);
    expect(result.metadata?.chains).toEqual(['A']);
    expect(result.metadata?.has_end_record).toBe(true);
  });

  it('rejects empty files', () => {
    const res = validatePDBContentClient('empty.pdb', '', 0);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/empty/i);
  });

  it('rejects unsupported file extensions', () => {
    const res = validatePDBContentClient('model.pkl', 'ATOM  1', 100);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/unsupported extension/i);
  });

  it('rejects binary null bytes', () => {
    const res = validatePDBContentClient('bad.pdb', 'HEADER\u0000BINARY', 20);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/null bytes/i);
  });

  it('rejects HTML/script/JSON disguised as a PDB file', () => {
    const html = validatePDBContentClient('evil.pdb', '<!DOCTYPE html><script>alert(1)</script>', 50);
    expect(html.valid).toBe(false);
    expect(html.errors[0]).toMatch(/html|script|json/i);

    const json = validatePDBContentClient('data.pdb', '{"atoms":[]}', 12);
    expect(json.valid).toBe(false);
  });

  it('rejects PDB files with no ATOM or HETATM coordinate lines', () => {
    const res = validatePDBContentClient('header_only.pdb', 'HEADER    TEST\nEND\n', 20);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/no atom or hetatm/i);
  });

  it('rejects files where coordinate columns are corrupted', () => {
    const corrupted = [
      'ATOM      1  N   MET A   1       BAD   COORD   DATA  1.00  0.00           N',
      'ATOM      2  CA  MET A   1       NAN     INF   XXXX  1.00  0.00           C',
      'END',
    ].join('\n');
    const res = validatePDBContentClient('corrupt.pdb', corrupted, corrupted.length);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('returns null for missing metadata fields instead of fabricating values', () => {
    const minimal =
      'ATOM      1  N   MET A   1      27.340  24.430   2.614  1.00 95.00           N\n';
    const res = validatePDBContentClient('alphafold_fake_name.pdb', minimal, minimal.length);
    expect(res.valid).toBe(true);
    expect(res.classification).toBe('unknown_local');
    expect(res.confidence_available).toBe(false);
    expect(res.metadata?.title).toBeNull();
    expect(res.metadata?.pdb_id).toBeNull();
    expect(res.metadata?.experimental_method).toBeNull();
    expect(res.metadata?.resolution_angstrom).toBeNull();
    expect(res.warnings.some((w) => /end record/i.test(w))).toBe(true);
    expect(parsePDBMetadataClient(minimal, 'no_end.pdb').residue_count).toBe(1);
  });

  it('detects declared experimental methods without changing unverified local provenance', () => {
    expect(isExperimentalMethodDeclared('X-RAY DIFFRACTION')).toBe(true);
    expect(isExperimentalMethodDeclared('ELECTRON MICROSCOPY')).toBe(true);
    expect(isExperimentalMethodDeclared('SOLUTION NMR')).toBe(true);
    expect(isExperimentalMethodDeclared('Cryo-EM')).toBe(true);
    expect(isExperimentalMethodDeclared('AlphaFold v2.0 prediction')).toBe(false);
    expect(isExperimentalMethodDeclared(null)).toBe(false);

    const cryoPdb = [
      'EXPDTA    ELECTRON MICROSCOPY',
      'ATOM      1  N   MET A   1      27.340  24.430   2.614  1.00 42.00           N',
      'END',
    ].join('\n');
    const parsed = validatePDBContentClient('local_cryo.pdb', cryoPdb, cryoPdb.length);
    expect(parsed.valid).toBe(true);
    expect(parsed.classification).toBe('unknown_local');
    expect(parsed.confidence_available).toBe(false);
    expect(isExperimentalMethodDeclared(parsed.metadata?.experimental_method)).toBe(true);
  });
});
