import json
import uuid
from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from app.services.fasta_quality_engine import (
    MAX_FASTA_BYTES,
    MAX_FASTA_FILES,
    analyze_fasta_batch,
)
from app.services.gemini_service import get_gemini_status, generate_gemini_insights
from app.services.validation_metrics import compute_confusion_metrics
from app.services.markdown_report_service import (
    build_genetic_markdown_report,
    build_eval_markdown_report,
)
from app.validators.upload_validator import validate_untrusted_upload

router = APIRouter(prefix="/api/genetic-analysis", tags=["genetic-analysis"])

# Lightweight in-memory history of completed analysis summaries (no raw sequences stored)
_ANALYSIS_STORE: dict[str, dict[str, Any]] = {}


class InsightsRequest(BaseModel):
    summary: dict[str, Any]
    selectedFiles: list[dict[str, Any]] = Field(default_factory=list)
    testCases: list[dict[str, Any]] = Field(default_factory=list)
    metrics: dict[str, Any] = Field(default_factory=dict)


class FastaFilePayload(BaseModel):
    name: str
    content: str
    size_bytes: int | None = None


class FastaQualityRequest(BaseModel):
    files: list[FastaFilePayload] = Field(default_factory=list)


@router.post("/fasta-quality")
def analyze_fasta_quality_json(req: FastaQualityRequest):
    """Run genuine Biopython + Pandas + NumPy quality analysis on uploaded FASTA text."""
    if len(req.files) == 0:
        raise HTTPException(status_code=400, detail="Provide at least one FASTA file to analyze.")
    if len(req.files) > MAX_FASTA_FILES:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_FASTA_FILES} FASTA files allowed.")
    try:
        report = analyze_fasta_batch([f.model_dump() for f in req.files])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    analysis_id = f"FQ-{uuid.uuid4().hex[:8].upper()}"
    report["analysisId"] = analysis_id
    # Store sanitized aggregate report only (zero raw sequences retained in memory)
    _ANALYSIS_STORE[analysis_id] = {
        "analysisId": analysis_id,
        "generatedAt": report["computedAt"],
        "fastaQuality": report,
    }
    return report


@router.post("/fasta-quality/upload")
async def analyze_fasta_quality_upload(files: list[UploadFile] = File(...)):
    """Run genuine Biopython + Pandas + NumPy quality analysis on multipart FASTA uploads."""
    if len(files) == 0:
        raise HTTPException(status_code=400, detail="Provide at least one FASTA file to analyze.")
    if len(files) > MAX_FASTA_FILES:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_FASTA_FILES} FASTA files allowed.")

    payload: list[dict[str, Any]] = []
    for f in files:
        raw = await f.read(MAX_FASTA_BYTES + 1)
        if len(raw) > MAX_FASTA_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File '{f.filename or 'upload.fasta'}' exceeds the 10 MB safety limit.",
            )
        text = raw.decode("utf-8", errors="replace")
        payload.append({"name": f.filename or "upload.fasta", "content": text, "size_bytes": len(raw)})

    report = analyze_fasta_batch(payload)
    analysis_id = f"FQ-{uuid.uuid4().hex[:8].upper()}"
    report["analysisId"] = analysis_id
    _ANALYSIS_STORE[analysis_id] = {
        "analysisId": analysis_id,
        "generatedAt": report["computedAt"],
        "fastaQuality": report,
    }
    return report


@router.get("/fasta-quality/{analysis_id}/report", response_class=PlainTextResponse)
def download_fasta_quality_report(analysis_id: str):
    entry = _ANALYSIS_STORE.get(analysis_id)
    if not entry or "fastaQuality" not in entry:
        raise HTTPException(status_code=404, detail="FASTA quality analysis ID not found.")
    return PlainTextResponse(
        entry["fastaQuality"]["reportMarkdown"],
        headers={"Content-Disposition": 'attachment; filename="FASTA_QUALITY_REPORT.md"'},
    )


@router.get("/status")
def genetic_status():
    return get_gemini_status()


@router.post("/summary")
def compute_summary(req: InsightsRequest):
    analysis_id = f"GA-{uuid.uuid4().hex[:8].upper()}"
    entry = {
        "analysisId": analysis_id,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "summary": req.summary,
        "selectedFiles": req.selectedFiles,
        "insights": None,
        "metrics": req.metrics,
        "testCases": req.testCases,
    }
    _ANALYSIS_STORE[analysis_id] = entry
    return entry


@router.post("/insights")
async def create_insights(req: InsightsRequest):
    insights = await generate_gemini_insights(req.summary)
    analysis_id = f"GA-{uuid.uuid4().hex[:8].upper()}"
    entry = {
        "analysisId": analysis_id,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "summary": req.summary,
        "selectedFiles": req.selectedFiles,
        "insights": insights,
        "metrics": req.metrics,
        "testCases": req.testCases,
    }
    _ANALYSIS_STORE[analysis_id] = entry
    return entry


@router.post("/validation-tests")
def run_backend_validation_tests():
    fixtures = [
        ("valid.json", json.dumps([{"record_id": "T1", "collection_year": 2024, "region_code": "R1"}]).encode(), False),
        ("malformed.json", b"{broken json", True),
        ("empty.json", b"", True),
        ("bad.pkl", b"binary", True),
        ("dup.json", json.dumps([{"record_id": "D1", "collection_year": 2023}, {"record_id": "D1", "collection_year": 2023}]).encode(), True),
        ("missing.json", json.dumps([{"record_id": "M1", "collection_year": None}]).encode(), True),
        ("bad_len.csv", b"record_id,collection_year,length_nt\nC1,2024,NOTNUM\n", True),
        ("ok.fasta", b">SYNTH_1\nACGTACGT\n", False),
    ]
    labeled: list[tuple[bool, bool]] = []
    results = []
    for fname, raw, expected_flag in fixtures:
        r = validate_untrusted_upload(fname, raw)
        actual_flag = r["validation_status"] in ("invalid", "warning")
        labeled.append((expected_flag, actual_flag))
        results.append({
            "fixture": fname,
            "expectedFlag": expected_flag,
            "actualFlag": actual_flag,
            "status": r["validation_status"],
            "passed": expected_flag == actual_flag,
        })
    metrics = compute_confusion_metrics(labeled)
    return {"results": results, "metrics": metrics}


@router.get("/results/{analysis_id}")
def get_analysis_results(analysis_id: str):
    if analysis_id not in _ANALYSIS_STORE:
        raise HTTPException(status_code=404, detail="Analysis ID not found.")
    return _ANALYSIS_STORE[analysis_id]


@router.get("/report/{analysis_id}", response_class=PlainTextResponse)
def download_genetic_report(analysis_id: str):
    if analysis_id not in _ANALYSIS_STORE:
        raise HTTPException(status_code=404, detail="Analysis ID not found.")
    md = build_genetic_markdown_report(_ANALYSIS_STORE[analysis_id])
    return PlainTextResponse(
        md,
        headers={"Content-Disposition": 'attachment; filename="GENETIC_ANALYSIS_REPORT.md"'},
    )


@router.get("/evaluation/{analysis_id}", response_class=PlainTextResponse)
def download_eval_report(analysis_id: str):
    if analysis_id not in _ANALYSIS_STORE:
        raise HTTPException(status_code=404, detail="Analysis ID not found.")
    md = build_eval_markdown_report(_ANALYSIS_STORE[analysis_id])
    return PlainTextResponse(
        md,
        headers={"Content-Disposition": 'attachment; filename="EVAL_REPORT.md"'},
    )
