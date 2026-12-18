import csv
import io
import json
import re
from pathlib import Path

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".json", ".csv", ".fasta", ".fa", ".fna"}
BLOCKED_EXTENSIONS = {
    ".exe", ".dll", ".bat", ".cmd", ".sh", ".ps1", ".js", ".mjs", ".py",
    ".pkl", ".pickle", ".pt", ".pth", ".onnx", ".h5", ".hdf5", ".ckpt",
    ".safetensors", ".joblib", ".zip", ".tar", ".gz", ".html", ".htm", ".svg",
}
IUPAC_RE = re.compile(r"^[ACGTUNRYKMSWBDHV-]+$", re.IGNORECASE)


def sanitize_filename(name: str) -> str:
    return Path(name or "upload").name[:180]


def validate_untrusted_upload(filename: str, raw: bytes) -> dict:
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    size = len(raw)

    if ext in BLOCKED_EXTENSIONS or ext not in ALLOWED_EXTENSIONS:
        reason = (
            f"Rejected for security: '{ext or 'none'}' files (executables, scripts, serialized ML checkpoints) are prohibited."
            if ext in BLOCKED_EXTENSIONS
            else f"Unsupported file format '{ext or 'none'}'. Allowed: .json, .csv, .fasta, .fa, .fna."
        )
        return {
            "filename": safe_name,
            "file_type": "unsupported",
            "size_bytes": size,
            "validation_status": "invalid",
            "record_count": 0,
            "valid_count": 0,
            "missing_count": 0,
            "duplicate_count": 0,
            "invalid_count": 0,
            "messages": [reason],
        }

    if size == 0:
        return {
            "filename": safe_name,
            "file_type": ext.lstrip("."),
            "size_bytes": 0,
            "validation_status": "invalid",
            "record_count": 0,
            "valid_count": 0,
            "missing_count": 0,
            "duplicate_count": 0,
            "invalid_count": 0,
            "messages": ["Uploaded file is empty (0 bytes)."],
        }

    if size > MAX_UPLOAD_BYTES:
        return {
            "filename": safe_name,
            "file_type": ext.lstrip("."),
            "size_bytes": size,
            "validation_status": "invalid",
            "record_count": 0,
            "valid_count": 0,
            "missing_count": 0,
            "duplicate_count": 0,
            "invalid_count": 0,
            "messages": [f"File exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB safety limit."],
        }

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return {
            "filename": safe_name,
            "file_type": ext.lstrip("."),
            "size_bytes": size,
            "validation_status": "invalid",
            "record_count": 0,
            "valid_count": 0,
            "missing_count": 0,
            "duplicate_count": 0,
            "invalid_count": 0,
            "messages": ["File must be valid UTF-8 text."],
        }

    seen_ids: set[str] = set()
    valid_count = missing_count = duplicate_count = invalid_count = 0
    messages: list[str] = []

    if ext == ".json":
        try:
            payload = json.loads(text)
        except json.JSONDecodeError as exc:
            return {
                "filename": safe_name,
                "file_type": "json",
                "size_bytes": size,
                "validation_status": "invalid",
                "record_count": 0,
                "valid_count": 0,
                "missing_count": 0,
                "duplicate_count": 0,
                "invalid_count": 0,
                "messages": [f"Malformed JSON: {exc.msg}"],
            }
        container_keys = ("records", "data", "items", "entries", "samples", "sequences", "results")
        if isinstance(payload, list):
            rows = payload
        elif isinstance(payload, dict):
            arr_key = next((k for k in container_keys if isinstance(payload.get(k), list)), None)
            rows = payload[arr_key] if arr_key else [payload]
        else:
            rows = []
        if not isinstance(rows, list) or len(rows) == 0:
            return {
                "filename": safe_name,
                "file_type": "json",
                "size_bytes": size,
                "validation_status": "invalid",
                "record_count": 0,
                "valid_count": 0,
                "missing_count": 0,
                "duplicate_count": 0,
                "invalid_count": 0,
                "messages": ["JSON contains no valid record array."],
            }
        for i, row in enumerate(rows):
            if not isinstance(row, dict):
                invalid_count += 1
                continue
            explicit_id = (
                row.get("record_id")
                or row.get("id")
                or row.get("accession")
                or row.get("sample_id")
                or row.get("sequence_id")
                or row.get("name")
            )
            rid = str(explicit_id or f"JSON-{i + 1}").strip()
            has_empty_year = ("collection_year" in row and row.get("collection_year") in (None, "")) and not row.get("date") and not row.get("collection_date")
            has_empty_region = "region_code" in row and row.get("region_code") in (None, "")
            len_val = row.get("length_nt") if "length_nt" in row else row.get("length")
            bad_len = False
            if len_val not in (None, ""):
                try:
                    float(len_val)
                except (TypeError, ValueError):
                    bad_len = True
            if explicit_id is not None and rid in seen_ids:
                duplicate_count += 1
            elif bad_len:
                invalid_count += 1
            elif has_empty_year or has_empty_region:
                missing_count += 1
            else:
                valid_count += 1
            seen_ids.add(rid)
        total = len(rows)
        messages.append(f"JSON schema checked: {total} record(s) accepted.")
        status = "warning" if (missing_count or duplicate_count or invalid_count) else "valid"
        return {
            "filename": safe_name,
            "file_type": "json",
            "size_bytes": size,
            "validation_status": status,
            "record_count": total,
            "valid_count": valid_count,
            "missing_count": missing_count,
            "duplicate_count": duplicate_count,
            "invalid_count": invalid_count,
            "messages": messages,
        }

    if ext == ".csv":
        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames:
            return {
                "filename": safe_name,
                "file_type": "csv",
                "size_bytes": size,
                "validation_status": "invalid",
                "record_count": 0,
                "valid_count": 0,
                "missing_count": 0,
                "duplicate_count": 0,
                "invalid_count": 0,
                "messages": ["CSV missing header row."],
            }
        rows = list(reader)
        if not rows:
            return {
                "filename": safe_name,
                "file_type": "csv",
                "size_bytes": size,
                "validation_status": "invalid",
                "record_count": 0,
                "valid_count": 0,
                "missing_count": 0,
                "duplicate_count": 0,
                "invalid_count": 0,
                "messages": ["CSV contains no data rows."],
            }
        for i, row in enumerate(rows):
            norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
            rid = norm.get("record_id") or norm.get("id") or f"CSV-{i + 1}"
            len_val = norm.get("length_nt") or norm.get("length") or ""
            if rid in seen_ids:
                duplicate_count += 1
            elif len_val and not len_val.isdigit():
                invalid_count += 1
            elif not (norm.get("collection_year") or norm.get("year")):
                missing_count += 1
            else:
                valid_count += 1
            seen_ids.add(rid)
        total = len(rows)
        messages.append(f"CSV parsed safely: {total} row(s) inspected.")
        status = "warning" if (missing_count or duplicate_count or invalid_count) else "valid"
        return {
            "filename": safe_name,
            "file_type": "csv",
            "size_bytes": size,
            "validation_status": status,
            "record_count": total,
            "valid_count": valid_count,
            "missing_count": missing_count,
            "duplicate_count": duplicate_count,
            "invalid_count": invalid_count,
            "messages": messages,
        }

    # FASTA syntax validation only (non-predictive)
    blocks = [b.strip() for b in re.split(r"(?=^>)", text, flags=re.MULTILINE) if b.strip()]
    if not blocks or not blocks[0].startswith(">"):
        return {
            "filename": safe_name,
            "file_type": "fasta",
            "size_bytes": size,
            "validation_status": "invalid",
            "record_count": 0,
            "valid_count": 0,
            "missing_count": 0,
            "duplicate_count": 0,
            "invalid_count": 0,
            "messages": ["Invalid FASTA: entries must begin with '>'."],
        }
    for blk in blocks:
        lines = blk.splitlines()
        label = lines[0][1:].strip().split()[0] if len(lines[0]) > 1 else "UNNAMED"
        seq = "".join(line.strip() for line in lines[1:])
        if label in seen_ids:
            duplicate_count += 1
        elif not seq or not IUPAC_RE.match(seq):
            invalid_count += 1
        else:
            valid_count += 1
        seen_ids.add(label)
    total = len(blocks)
    messages.append(f"FASTA syntax validated: {total} synthetic entry/entries checked.")
    status = "warning" if (duplicate_count or invalid_count) else "valid"
    return {
        "filename": safe_name,
        "file_type": "fasta",
        "size_bytes": size,
        "validation_status": status,
        "record_count": total,
        "valid_count": valid_count,
        "missing_count": 0,
        "duplicate_count": duplicate_count,
        "invalid_count": invalid_count,
        "messages": messages,
    }
