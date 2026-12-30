"""
Protein structure repository & PDB validation service.

Strictly serves allowlisted experimentally determined demonstration structures
and validates user-uploaded PDB text files purely as structural data.
Performs zero AI structure prediction, mutation inference, or file execution.
"""

from __future__ import annotations

import hashlib
import math
import re
from pathlib import Path
from typing import Any

MAX_PDB_BYTES = 10 * 1024 * 1024  # 10 MB safety limit
ALLOWED_EXTENSIONS = {".pdb", ".ent"}

STRUCTURES_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "structures"

# Allowlisted demonstration structures (prevents path traversal)
DEMO_STRUCTURES: dict[str, dict[str, Any]] = {
    "ubiquitin": {
        "id": "ubiquitin",
        "filename": "ubiquitin.pdb",
        "protein_name": "Human ubiquitin",
        "pdb_id": "1UBQ",
        "uniprot_id": None,
        "entry_id": "1UBQ",
        "residues": 76,
        "experimental_method": "X-ray diffraction",
        "resolution_angstrom": 1.8,
        "model_info": None,
        "source_name": "RCSB Protein Data Bank",
        "source_url": "https://www.rcsb.org/structure/1UBQ",
        "download_url": "https://files.rcsb.org/download/1UBQ.pdb",
        "classification": "experimentally_determined",
        "classification_label": "Experimentally Determined",
        "confidence_available": False,
        "confidence_metadata": None,
        "description": (
            "Experimentally determined crystal structure of human ubiquitin (PDB ID: 1UBQ), "
            "resolved at 1.8 angstroms via X-ray diffraction. B-factor values represent "
            "crystallographic temperature factors, not pLDDT confidence scores."
        ),
    },
    "lysozyme_c_p61626": {
        "id": "lysozyme_c_p61626",
        "filename": "lysozyme_c_p61626.pdb",
        "protein_name": "Human Lysozyme C",
        "pdb_id": None,
        "uniprot_id": "P61626",
        "entry_id": "AF-P61626-F1",
        "residues": 148,
        "experimental_method": "Computational prediction (AlphaFold DB)",
        "resolution_angstrom": None,
        "model_info": "AlphaFold Monomer v2.0 (AlphaFold DB model v6)",
        "source_name": "AlphaFold Protein Structure Database",
        "source_url": "https://alphafold.ebi.ac.uk/entry/P61626",
        "download_url": "https://alphafold.ebi.ac.uk/files/AF-P61626-F1-model_v6.pdb",
        "classification": "computational_precomputed",
        "classification_label": "Previously Computed AI Prediction",
        "confidence_available": True,
        "confidence_metadata": {
            "metric_name": "pLDDT",
            "source_api": "https://alphafold.ebi.ac.uk/api/prediction/P61626",
            "model_version": 6,
            "model_created_date": "2025-08-01",
            "global_mean_plddt": 94.06,
            "fraction_very_high": 0.878,
            "fraction_confident": 0.02,
            "fraction_low": 0.088,
            "fraction_very_low": 0.014,
            "organism": "Homo sapiens",
        },
        "description": (
            "Previously computed AlphaFold Protein Structure Database prediction for human "
            "Lysozyme C (UniProt: P61626, Entry: AF-P61626-F1, model v6). B-factor column "
            "contains published per-residue pLDDT confidence estimates."
        ),
    },
}

_PDB_ID_HEADER_RE = re.compile(r"\b([0-9][A-Za-z0-9]{3})\b")
_RESOLUTION_RE = re.compile(r"RESOLUTION\.\s+([0-9]+(?:\.[0-9]+)?)\s+ANGSTROM", re.IGNORECASE)


def resolve_demo_structure_path(structure_id: str) -> tuple[dict[str, Any], Path] | None:
    """Resolve an allowlisted demonstration structure safely within STRUCTURES_DIR."""
    meta = DEMO_STRUCTURES.get(structure_id.strip().lower())
    if not meta:
        return None
    base_dir = STRUCTURES_DIR.resolve()
    candidate = (base_dir / meta["filename"]).resolve()
    if candidate.parent != base_dir or not candidate.is_file():
        return None
    return meta, candidate


def parse_pdb_metadata(text: str, fallback_filename: str = "structure.pdb") -> dict[str, Any]:
    """Extract structural counts and header metadata strictly from real PDB text records."""
    header_line = ""
    title_parts: list[str] = []
    expdta_parts: list[str] = []
    resolution: float | None = None
    pdb_id: str | None = None

    atom_count = 0
    hetatm_count = 0
    valid_coord_count = 0
    malformed_coord_count = 0
    helix_count = 0
    sheet_count = 0
    model_count = 0
    chains: set[str] = set()
    protein_residues: set[tuple[str, str, str]] = set()
    elements: set[str] = set()
    has_end = False

    for line in text.splitlines():
        rec = line[:6].strip()
        if rec == "HEADER" and not header_line:
            header_line = line[10:50].strip()
            id_field = line[62:66].strip()
            if id_field and _PDB_ID_HEADER_RE.fullmatch(id_field):
                pdb_id = id_field.upper()
        elif rec == "TITLE":
            part = line[10:80].strip()
            if part:
                title_parts.append(part)
        elif rec == "EXPDTA":
            part = line[10:79].strip()
            if part:
                expdta_parts.append(part)
        elif rec == "REMARK" and line[6:10].strip() == "2" and resolution is None:
            m = _RESOLUTION_RE.search(line)
            if m:
                try:
                    resolution = float(m.group(1))
                except ValueError:
                    resolution = None
        elif rec == "HELIX":
            helix_count += 1
        elif rec == "SHEET":
            sheet_count += 1
        elif rec == "MODEL":
            model_count += 1
        elif rec == "END":
            has_end = True
        elif rec in ("ATOM", "HETATM"):
            if rec == "ATOM":
                atom_count += 1
            else:
                hetatm_count += 1

            # Standard fixed-width PDB coordinate columns: x=30:38, y=38:46, z=46:54
            if len(line) >= 54:
                try:
                    x = float(line[30:38])
                    y = float(line[38:46])
                    z = float(line[46:54])
                    if math.isfinite(x) and math.isfinite(y) and math.isfinite(z):
                        valid_coord_count += 1
                    else:
                        malformed_coord_count += 1
                except ValueError:
                    malformed_coord_count += 1
            else:
                malformed_coord_count += 1

            chain = line[21:22].strip() if len(line) >= 22 else ""
            if chain:
                chains.add(chain)
            if rec == "ATOM" and len(line) >= 27:
                res_seq = line[22:26].strip()
                icode = line[26:27].strip()
                if res_seq:
                    protein_residues.add((chain or "_", res_seq, icode))
            if len(line) >= 78:
                el = line[76:78].strip()
                if el:
                    elements.add(el.upper())

    title = " ".join(title_parts).strip() or header_line or None
    exp_method = " ".join(expdta_parts).strip() or None

    return {
        "pdb_id": pdb_id,
        "title": title,
        "header_classification": header_line or None,
        "experimental_method": exp_method,
        "resolution_angstrom": resolution,
        "atom_count": atom_count,
        "hetatm_count": hetatm_count,
        "valid_coordinate_records": valid_coord_count,
        "malformed_coordinate_records": malformed_coord_count,
        "residue_count": len(protein_residues),
        "chains": sorted(chains),
        "chain_count": len(chains),
        "helix_count": helix_count,
        "sheet_count": sheet_count,
        "model_count": max(1, model_count) if (atom_count + hetatm_count) > 0 else 0,
        "elements": sorted(elements),
        "has_end_record": has_end,
    }


def _find_verified_demo_by_sha256(digest: str) -> dict[str, Any] | None:
    """Match uploaded raw bytes strictly by exact SHA-256 against allowlisted demo assets."""
    for sid, meta in DEMO_STRUCTURES.items():
        resolved = resolve_demo_structure_path(sid)
        if not resolved:
            continue
        _, path = resolved
        if hashlib.sha256(path.read_bytes()).hexdigest() == digest:
            return meta
    return None


def validate_pdb_bytes(filename: str, raw: bytes) -> dict[str, Any]:
    """Safely validate an untrusted uploaded PDB file strictly as structural text data."""
    safe_name = Path(filename or "upload.pdb").name
    ext = Path(safe_name).suffix.lower()
    size_bytes = len(raw)
    errors: list[str] = []
    warnings: list[str] = []

    if size_bytes == 0:
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": 0,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": ["Uploaded file is empty (0 bytes)."],
            "warnings": [],
            "metadata": None,
        }

    if size_bytes > MAX_PDB_BYTES:
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": [f"File exceeds the {MAX_PDB_BYTES // (1024 * 1024)} MB safety limit."],
            "warnings": [],
            "metadata": None,
        }

    if ext not in ALLOWED_EXTENSIONS:
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": [
                f"Unsupported extension '{ext or 'none'}'. Only standard .pdb or .ent structural text files are accepted."
            ],
            "warnings": [],
            "metadata": None,
        }

    if b"\x00" in raw:
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": ["File contains binary null bytes and is not a valid text PDB file."],
            "warnings": [],
            "metadata": None,
        }

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        try:
            text = raw.decode("latin-1")
            warnings.append("File decoded using Latin-1 fallback; UTF-8/ASCII is recommended.")
        except Exception:
            return {
                "valid": False,
                "filename": safe_name,
                "size_bytes": size_bytes,
                "sha256": None,
                "matched_demo_id": None,
                "classification": "invalid",
                "confidence_available": False,
                "confidence_metadata": None,
                "errors": ["Unable to decode file as text."],
                "warnings": [],
                "metadata": None,
            }

    head_lower = text[:400].lstrip().lower()
    if head_lower.startswith(("<!doctype", "<html", "<script", "<?xml", "{", "[")):
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": ["File content appears to be HTML, XML, script, or JSON rather than PDB format."],
            "warnings": [],
            "metadata": None,
        }

    meta = parse_pdb_metadata(text, safe_name)

    if meta["atom_count"] + meta["hetatm_count"] == 0:
        errors.append("No ATOM or HETATM coordinate records found in file.")
    elif meta["valid_coordinate_records"] == 0:
        errors.append("Coordinate records were present but none contained valid finite X/Y/Z coordinates.")

    if meta["malformed_coordinate_records"] > 0:
        ratio = meta["malformed_coordinate_records"] / max(1, meta["atom_count"] + meta["hetatm_count"])
        if ratio > 0.25:
            errors.append(
                f"{meta['malformed_coordinate_records']} malformed coordinate records detected; file appears corrupted."
            )
        else:
            warnings.append(
                f"{meta['malformed_coordinate_records']} coordinate line(s) could not be parsed cleanly."
            )

    if not meta["has_end_record"] and not errors:
        warnings.append("File omits an explicit END record; structure may still render if coordinates are complete.")

    if meta["atom_count"] == 0 and meta["hetatm_count"] > 0 and not errors:
        warnings.append("File contains only HETATM records (no standard protein ATOM backbone records).")

    digest = hashlib.sha256(raw).hexdigest() if not errors else None
    matched = _find_verified_demo_by_sha256(digest) if digest else None

    if errors:
        return {
            "valid": False,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": None,
            "matched_demo_id": None,
            "classification": "invalid",
            "confidence_available": False,
            "confidence_metadata": None,
            "errors": errors,
            "warnings": warnings,
            "metadata": None,
        }

    if matched:
        return {
            "valid": True,
            "filename": safe_name,
            "size_bytes": size_bytes,
            "sha256": digest,
            "matched_demo_id": matched["id"],
            "classification": matched["classification"],
            "confidence_available": bool(matched["confidence_available"]),
            "confidence_metadata": matched["confidence_metadata"],
            "errors": [],
            "warnings": warnings,
            "metadata": meta,
        }

    return {
        "valid": True,
        "filename": safe_name,
        "size_bytes": size_bytes,
        "sha256": digest,
        "matched_demo_id": None,
        "classification": "unknown_local",
        "confidence_available": False,
        "confidence_metadata": None,
        "errors": [],
        "warnings": warnings,
        "metadata": meta,
    }


def list_demo_structures() -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for sid, meta in DEMO_STRUCTURES.items():
        resolved = resolve_demo_structure_path(sid)
        if not resolved:
            items.append({**meta, "available": False, "size_bytes": 0, "sha256": None, "parsed": None})
            continue
        _, path = resolved
        raw = path.read_bytes()
        parsed = parse_pdb_metadata(raw.decode("utf-8", errors="replace"), meta["filename"])
        items.append(
            {
                **meta,
                "available": True,
                "size_bytes": len(raw),
                "sha256": hashlib.sha256(raw).hexdigest(),
                "parsed": parsed,
            }
        )
    return items


def get_demo_structure_metadata(structure_id: str) -> dict[str, Any] | None:
    resolved = resolve_demo_structure_path(structure_id)
    if not resolved:
        return None
    meta, path = resolved
    raw = path.read_bytes()
    parsed = parse_pdb_metadata(raw.decode("utf-8", errors="replace"), meta["filename"])
    return {
        **meta,
        "available": True,
        "size_bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "parsed": parsed,
    }
