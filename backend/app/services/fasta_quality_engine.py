"""
Real FASTA Dataset Quality Analysis Engine.

Uses Biopython (Bio.SeqIO.FastaIO.SimpleFastaParser), Pandas, and NumPy to compute
genuine aggregate quality statistics from uploaded FASTA text files.

Strictly limited to dataset quality measurement:
- Does NOT perform pathogen variant prediction, mutation scoring, or biological inference.
- Does NOT generate downstream modeling sequence collections.
- Does NOT echo raw sequence contents inside aggregate reports or external AI prompts.
"""

from __future__ import annotations

import hashlib
import io
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from Bio.SeqIO.FastaIO import SimpleFastaParser

MAX_FASTA_BYTES = 10 * 1024 * 1024  # 10 MB per file safety limit
MAX_FASTA_FILES = 20

# Permissive IUPAC nucleotide + amino acid alphabet (plus gap '-') for basic character QA
_VALID_SEQ_CHARS_RE = re.compile(r"^[A-Za-z*\-]+$")
_HTML_OR_JSON_RE = re.compile(r"^\s*(<!doctype|<html|<script|<\?xml|\{|\[)", re.IGNORECASE)


def _safe_pct(num: int, den: int) -> float:
    return round((num / den) * 100.0, 2) if den > 0 else 0.0


def _analyze_single_fasta_text(
    filename: str,
    text: str,
    size_bytes: int,
    global_seen_ids: set[str],
    global_seen_seq_hashes: set[str],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Parse one FASTA text payload strictly using Biopython SimpleFastaParser."""
    safe_name = Path(filename or "upload.fasta").name
    warnings: list[str] = []
    file_records: list[dict[str, Any]] = []

    if size_bytes == 0 or not text.strip():
        return (
            {
                "filename": safe_name,
                "sizeBytes": size_bytes,
                "status": "invalid",
                "totalRecords": 0,
                "validRecords": 0,
                "invalidRecords": 0,
                "duplicateIdRecords": 0,
                "duplicateSequenceRecords": 0,
                "missingIdRecords": 0,
                "emptySequenceRecords": 0,
                "validPct": 0.0,
                "invalidPct": 0.0,
                "duplicateIdPct": 0.0,
                "missingIdPct": 0.0,
                "emptySequencePct": 0.0,
                "minLength": None,
                "maxLength": None,
                "meanLength": None,
                "medianLength": None,
                "stdLength": None,
                "totalCharacters": 0,
                "warnings": ["File is empty or contains only whitespace."],
            },
            [],
        )

    if size_bytes > MAX_FASTA_BYTES:
        return (
            {
                "filename": safe_name,
                "sizeBytes": size_bytes,
                "status": "invalid",
                "totalRecords": 0,
                "validRecords": 0,
                "invalidRecords": 0,
                "duplicateIdRecords": 0,
                "duplicateSequenceRecords": 0,
                "missingIdRecords": 0,
                "emptySequenceRecords": 0,
                "validPct": 0.0,
                "invalidPct": 0.0,
                "duplicateIdPct": 0.0,
                "missingIdPct": 0.0,
                "emptySequencePct": 0.0,
                "minLength": None,
                "maxLength": None,
                "meanLength": None,
                "medianLength": None,
                "stdLength": None,
                "totalCharacters": 0,
                "warnings": [f"File exceeds {MAX_FASTA_BYTES // (1024 * 1024)} MB safety limit."],
            },
            [],
        )

    if "\x00" in text or _HTML_OR_JSON_RE.match(text[:300]):
        return (
            {
                "filename": safe_name,
                "sizeBytes": size_bytes,
                "status": "invalid",
                "totalRecords": 0,
                "validRecords": 0,
                "invalidRecords": 0,
                "duplicateIdRecords": 0,
                "duplicateSequenceRecords": 0,
                "missingIdRecords": 0,
                "emptySequenceRecords": 0,
                "validPct": 0.0,
                "invalidPct": 0.0,
                "duplicateIdPct": 0.0,
                "missingIdPct": 0.0,
                "emptySequencePct": 0.0,
                "minLength": None,
                "maxLength": None,
                "meanLength": None,
                "medianLength": None,
                "stdLength": None,
                "totalCharacters": 0,
                "warnings": ["File content is not valid FASTA text (binary, HTML, XML, or JSON detected)."],
            },
            [],
        )

    # Check if there are non-blank lines before the first '>' header
    stripped_lines = [ln for ln in text.splitlines() if ln.strip()]
    if stripped_lines and not stripped_lines[0].lstrip().startswith(">"):
        warnings.append("File contains text before the first '>' FASTA header; leading content was ignored.")

    handle = io.StringIO(text)
    parsed_entries = list(SimpleFastaParser(handle))

    if len(parsed_entries) == 0:
        return (
            {
                "filename": safe_name,
                "sizeBytes": size_bytes,
                "status": "invalid",
                "totalRecords": 0,
                "validRecords": 0,
                "invalidRecords": 0,
                "duplicateIdRecords": 0,
                "duplicateSequenceRecords": 0,
                "missingIdRecords": 0,
                "emptySequenceRecords": 0,
                "validPct": 0.0,
                "invalidPct": 0.0,
                "duplicateIdPct": 0.0,
                "missingIdPct": 0.0,
                "emptySequencePct": 0.0,
                "minLength": None,
                "maxLength": None,
                "meanLength": None,
                "medianLength": None,
                "stdLength": None,
                "totalCharacters": 0,
                "warnings": ["No '>' FASTA record headers found in file."],
            },
            [],
        )

    for idx, (header_raw, seq_raw) in enumerate(parsed_entries, start=1):
        header_clean = header_raw.strip()
        record_id = header_clean.split()[0] if header_clean else ""
        seq_clean = re.sub(r"\s+", "", seq_raw)
        seq_len = len(seq_clean)

        is_missing_id = not bool(record_id)
        is_empty_seq = seq_len == 0
        has_invalid_chars = (not is_empty_seq) and (not bool(_VALID_SEQ_CHARS_RE.match(seq_clean)))

        is_dup_id = (not is_missing_id) and (record_id in global_seen_ids)
        if not is_missing_id:
            global_seen_ids.add(record_id)

        seq_hash = (
            hashlib.sha256(seq_clean.upper().encode("utf-8")).hexdigest()
            if not is_empty_seq
            else None
        )
        is_dup_seq = bool(seq_hash and seq_hash in global_seen_seq_hashes)
        if seq_hash:
            global_seen_seq_hashes.add(seq_hash)

        is_invalid = is_missing_id or is_empty_seq or has_invalid_chars
        is_valid = (not is_invalid) and (not is_dup_id)

        file_records.append(
            {
                "filename": safe_name,
                "record_index": idx,
                "record_id_present": not is_missing_id,
                "is_missing_id": is_missing_id,
                "is_empty_seq": is_empty_seq,
                "has_invalid_chars": has_invalid_chars,
                "is_dup_id": is_dup_id,
                "is_dup_seq": is_dup_seq,
                "is_invalid": is_invalid,
                "is_valid": is_valid,
                "length": seq_len,
            }
        )

    df_f = pd.DataFrame(file_records)
    total = int(len(df_f))
    valid_c = int(df_f["is_valid"].sum())
    invalid_c = int(df_f["is_invalid"].sum())
    dup_id_c = int(df_f["is_dup_id"].sum())
    dup_seq_c = int(df_f["is_dup_seq"].sum())
    miss_id_c = int(df_f["is_missing_id"].sum())
    empty_c = int(df_f["is_empty_seq"].sum())

    non_empty_lens = df_f.loc[df_f["length"] > 0, "length"].to_numpy(dtype=np.float64)
    total_chars = int(np.sum(non_empty_lens)) if len(non_empty_lens) > 0 else 0

    if dup_id_c > 0:
        warnings.append(f"{dup_id_c} duplicate identifier(s) detected.")
    if miss_id_c > 0:
        warnings.append(f"{miss_id_c} record(s) are missing a FASTA identifier.")
    if empty_c > 0:
        warnings.append(f"{empty_c} empty sequence record(s) detected.")
    if int(df_f["has_invalid_chars"].sum()) > 0:
        warnings.append(
            f"{int(df_f['has_invalid_chars'].sum())} record(s) contain unexpected non-alphabetic characters."
        )

    status = "valid"
    if valid_c == 0 and total > 0:
        status = "invalid"
    elif invalid_c > 0 or dup_id_c > 0 or warnings:
        status = "warning"

    file_summary = {
        "filename": safe_name,
        "sizeBytes": size_bytes,
        "status": status,
        "totalRecords": total,
        "validRecords": valid_c,
        "invalidRecords": invalid_c,
        "duplicateIdRecords": dup_id_c,
        "duplicateSequenceRecords": dup_seq_c,
        "missingIdRecords": miss_id_c,
        "emptySequenceRecords": empty_c,
        "validPct": _safe_pct(valid_c, total),
        "invalidPct": _safe_pct(invalid_c, total),
        "duplicateIdPct": _safe_pct(dup_id_c, total),
        "missingIdPct": _safe_pct(miss_id_c, total),
        "emptySequencePct": _safe_pct(empty_c, total),
        "minLength": int(np.min(non_empty_lens)) if len(non_empty_lens) > 0 else None,
        "maxLength": int(np.max(non_empty_lens)) if len(non_empty_lens) > 0 else None,
        "meanLength": round(float(np.mean(non_empty_lens)), 2) if len(non_empty_lens) > 0 else None,
        "medianLength": round(float(np.median(non_empty_lens)), 2) if len(non_empty_lens) > 0 else None,
        "stdLength": round(float(np.std(non_empty_lens)), 2) if len(non_empty_lens) > 0 else None,
        "totalCharacters": total_chars,
        "warnings": warnings,
    }
    return file_summary, file_records


def analyze_fasta_batch(files: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Analyze a batch of uploaded FASTA text files using Biopython + Pandas + NumPy.
    Each entry: {"name": str, "content": str, "size_bytes": int}
    """
    t0 = time.perf_counter()
    if len(files) > MAX_FASTA_FILES:
        raise ValueError(f"Maximum {MAX_FASTA_FILES} FASTA files allowed per analysis request.")

    global_seen_ids: set[str] = set()
    global_seen_seq_hashes: set[str] = set()
    file_summaries: list[dict[str, Any]] = []
    all_records: list[dict[str, Any]] = []

    for item in files:
        name = str(item.get("name") or "upload.fasta")
        content = str(item.get("content") or "")
        size_bytes = int(item.get("size_bytes") if item.get("size_bytes") is not None else len(content.encode("utf-8")))
        fs, recs = _analyze_single_fasta_text(name, content, size_bytes, global_seen_ids, global_seen_seq_hashes)
        file_summaries.append(fs)
        all_records.extend(recs)

    if all_records:
        df = pd.DataFrame(all_records)
        total_records = int(len(df))
        valid_records = int(df["is_valid"].sum())
        invalid_records = int(df["is_invalid"].sum())
        dup_id_records = int(df["is_dup_id"].sum())
        dup_seq_records = int(df["is_dup_seq"].sum())
        missing_id_records = int(df["is_missing_id"].sum())
        empty_seq_records = int(df["is_empty_seq"].sum())
        invalid_char_records = int(df["has_invalid_chars"].sum())
        non_empty_lens = df.loc[df["length"] > 0, "length"].to_numpy(dtype=np.float64)
    else:
        total_records = valid_records = invalid_records = 0
        dup_id_records = dup_seq_records = missing_id_records = empty_seq_records = invalid_char_records = 0
        non_empty_lens = np.array([], dtype=np.float64)

    # Real NumPy sequence length statistics
    if len(non_empty_lens) > 0:
        min_len = int(np.min(non_empty_lens))
        max_len = int(np.max(non_empty_lens))
        mean_len = round(float(np.mean(non_empty_lens)), 2)
        median_len = round(float(np.median(non_empty_lens)), 2)
        std_len = round(float(np.std(non_empty_lens)), 2)
        total_chars = int(np.sum(non_empty_lens))

        if min_len == max_len:
            length_histogram = [{"label": f"{min_len}", "min": min_len, "max": max_len, "count": int(len(non_empty_lens))}]
        else:
            bins = min(8, max(2, len(np.unique(non_empty_lens))))
            counts, edges = np.histogram(non_empty_lens, bins=bins)
            length_histogram = []
            for i, cnt in enumerate(counts):
                lo = int(round(edges[i]))
                hi = int(round(edges[i + 1]))
                length_histogram.append(
                    {
                        "label": f"{lo}–{hi}" if lo != hi else f"{lo}",
                        "min": lo,
                        "max": hi,
                        "count": int(cnt),
                    }
                )
    else:
        min_len = max_len = None
        mean_len = median_len = std_len = None
        total_chars = 0
        length_histogram = []

    quality_breakdown = [
        {"name": "Valid Unique", "count": valid_records, "pct": _safe_pct(valid_records, total_records), "color": "#0B716D"},
        {"name": "Duplicate ID", "count": dup_id_records, "pct": _safe_pct(dup_id_records, total_records), "color": "#7068BC"},
        {"name": "Missing ID", "count": missing_id_records, "pct": _safe_pct(missing_id_records, total_records), "color": "#D89A38"},
        {"name": "Empty Seq", "count": empty_seq_records, "pct": _safe_pct(empty_seq_records, total_records), "color": "#E07A5F"},
        {"name": "Invalid Chars", "count": invalid_char_records, "pct": _safe_pct(invalid_char_records, total_records), "color": "#C95252"},
    ]

    file_comparison = [
        {
            "filename": fs["filename"],
            "valid": fs["validRecords"],
            "invalid": fs["invalidRecords"],
            "duplicateId": fs["duplicateIdRecords"],
            "validPct": fs["validPct"],
        }
        for fs in file_summaries
    ]

    duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    aggregate = {
        "totalFiles": len(file_summaries),
        "totalRecords": total_records,
        "validRecords": valid_records,
        "invalidRecords": invalid_records,
        "duplicateIdRecords": dup_id_records,
        "duplicateSequenceRecords": dup_seq_records,
        "missingIdRecords": missing_id_records,
        "emptySequenceRecords": empty_seq_records,
        "invalidCharRecords": invalid_char_records,
        "validPct": _safe_pct(valid_records, total_records),
        "invalidPct": _safe_pct(invalid_records, total_records),
        "duplicateIdPct": _safe_pct(dup_id_records, total_records),
        "missingIdPct": _safe_pct(missing_id_records, total_records),
        "emptySequencePct": _safe_pct(empty_seq_records, total_records),
        "completenessPct": _safe_pct(valid_records, total_records),
        "lengthStats": {
            "min": min_len,
            "max": max_len,
            "mean": mean_len,
            "median": median_len,
            "std": std_len,
            "totalCharacters": total_chars,
            "nonEmptyCount": int(len(non_empty_lens)),
        },
    }

    report = {
        "engine": "Biopython + Pandas + NumPy",
        "scope": "Dataset Quality Analysis (Non-Predictive)",
        "computedAt": datetime.now(timezone.utc).isoformat(),
        "durationMs": duration_ms,
        "aggregate": aggregate,
        "files": file_summaries,
        "charts": {
            "qualityBreakdown": quality_breakdown,
            "lengthHistogram": length_histogram,
            "fileComparison": file_comparison,
        },
        "disclaimer": (
            "Measurements describe structural/formatting quality of uploaded FASTA records only. "
            "Separate from biological predictions, variant analysis, and machine learning accuracy. "
            "Raw sequences are never returned or transmitted to external AI services."
        ),
    }
    report["reportMarkdown"] = build_fasta_quality_markdown(report)
    return report


def build_fasta_quality_markdown(report: dict[str, Any]) -> str:
    agg = report["aggregate"]
    ls = agg["lengthStats"]
    file_rows = "\n".join(
        f"| `{f['filename']}` | {f['totalRecords']} | {f['validRecords']} | {f['invalidRecords']} | "
        f"{f['duplicateIdRecords']} | {f['missingIdRecords']} | {f['emptySequenceRecords']} | {f['validPct']}% | {f['status'].upper()} |"
        for f in report.get("files", [])
    ) or "| _None_ | 0 | 0 | 0 | 0 | 0 | 0 | 0% | — |"

    return f"""# BioScope — FASTA Dataset Quality Report

- **Engine:** {report['engine']}
- **Computed At:** {report['computedAt']}
- **Measured Execution Time:** {report['durationMs']} ms
- **Scope:** {report['scope']}

> {report['disclaimer']}

## Aggregate Dataset Quality Summary
- **Files Analyzed:** {agg['totalFiles']}
- **Total Records:** {agg['totalRecords']}
- **Valid Unique Records:** {agg['validRecords']} ({agg['validPct']}%)
- **Invalid Records:** {agg['invalidRecords']} ({agg['invalidPct']}%)
- **Duplicate IDs:** {agg['duplicateIdRecords']} ({agg['duplicateIdPct']}%)
- **Duplicate Exact Sequences:** {agg['duplicateSequenceRecords']}
- **Missing Identifiers:** {agg['missingIdRecords']} ({agg['missingIdPct']}%)
- **Empty Sequences:** {agg['emptySequenceRecords']} ({agg['emptySequencePct']}%)
- **Invalid Character Records:** {agg['invalidCharRecords']}

## Aggregate Sequence Length Statistics (Non-Empty Records)
- **Non-Empty Records:** {ls['nonEmptyCount']}
- **Total Characters:** {ls['totalCharacters']}
- **Minimum Length:** {ls['min'] if ls['min'] is not None else 'Not available'}
- **Maximum Length:** {ls['max'] if ls['max'] is not None else 'Not available'}
- **Mean Length:** {ls['mean'] if ls['mean'] is not None else 'Not available'}
- **Median Length:** {ls['median'] if ls['median'] is not None else 'Not available'}
- **Std Deviation:** {ls['std'] if ls['std'] is not None else 'Not available'}

## File-Wise Breakdown

| File | Total | Valid | Invalid | Dup ID | Missing ID | Empty Seq | Valid % | Status |
|---|---|---|---|---|---|---|---|---|
{file_rows}

## Limitations
- Quality percentages measure FASTA syntax, completeness, and uniqueness only.
- Does not perform pathogen variant prediction, immune escape scoring, or downstream modeling.
"""
