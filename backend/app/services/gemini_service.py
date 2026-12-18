"""
Google Gemini AI service for sanitized aggregate dataset interpretation.
NEVER accepts or forwards raw uploaded sequences, biological model checkpoints,
or personal information. Falls back transparently to a deterministic
'Local statistical summary' when GEMINI_API_KEY is unset or unreachable.
"""

import json
import os
from typing import Any
import httpx

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"


def get_gemini_status() -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    return {
        "configured": bool(api_key),
        "model": model,
        "provider": "gemini" if api_key else "local_fallback",
    }


def build_local_statistical_summary(summary: dict[str, Any]) -> dict[str, Any]:
    total = int(summary.get("totalRecords", 0))
    valid = int(summary.get("validRecords", 0))
    missing = int(summary.get("missingRecords", 0))
    invalid = int(summary.get("invalidRecords", 0))
    duplicate = int(summary.get("duplicateRecords", 0))
    file_count = int(summary.get("selectedFileCount", 0))
    span = str(summary.get("dateSpan", "Unavailable"))
    completeness = float(summary.get("completenessPercent", 0.0))
    formats = summary.get("formatDistribution", {})
    format_str = ", ".join(f"{k}: {v}" for k, v in formats.items()) if formats else "none"

    flagged = missing + invalid + duplicate
    quality_note = (
        f"All {valid} inspected record(s) passed schema validation with {completeness}% completeness."
        if total > 0 and flagged == 0
        else f"{valid} of {total} record(s) passed validation ({completeness}% completeness). "
        f"Flagged totals: {missing} missing, {invalid} invalid, {duplicate} duplicate."
    )

    recommendations = []
    if duplicate > 0:
        recommendations.append(f"Review and deduplicate {duplicate} repeated record identifier(s).")
    if missing > 0:
        recommendations.append(f"Populate missing metadata fields across {missing} flagged record(s).")
    if invalid > 0:
        recommendations.append(f"Inspect {invalid} record(s) that failed numeric or format validation.")
    if span == "Unavailable" or "unavailable" in span.lower():
        recommendations.append("Include explicit ISO collection dates (YYYY-MM or YYYY-MM-DD) for temporal charts.")
    recommendations.append("Maintain automated validation checks on synthetic fixtures prior to analysis.")
    recommendations.append("Keep external educational references clearly separated from uploaded demonstration records.")

    return {
        "source": "local_fallback",
        "source_label": "Local statistical summary",
        "model": None,
        "fallback_reason": "GEMINI_API_KEY not configured or external service unavailable.",
        "executive_summary": (
            f"Inspected {total} demonstration record(s) across {file_count} selected file(s) "
            f"(formats: {format_str}). Date coverage: {span}. Completeness: {completeness}%."
        ),
        "data_quality": quality_note,
        "historical_coverage": f"Observed historical metadata span: {span}. Counts reflect only supplied records.",
        "consistency_observations": [
            f"Total records inspected: {total}",
            f"Valid records: {valid} ({completeness}%)",
            f"Duplicate identifiers detected: {duplicate}",
            f"Missing metadata records: {missing}",
            f"Invalid format records: {invalid}",
        ],
        "recommendations": recommendations,
        "limitations": [
            "Statistical summary describes demonstration data quality only.",
            "Does not perform Nipah mutation escape, receptor affinity, or organ-targeting prediction.",
            "Dataset completeness does not measure biological classification accuracy.",
        ],
        "software_improvements": [
            "Run the automated synthetic validation test suite (TC-001 through TC-018) after schema changes.",
            "Retain strict extension allow-listing and UTF-8 checks for all untrusted uploads.",
        ],
    }


async def generate_gemini_insights(summary: dict[str, Any]) -> dict[str, Any]:
    status = get_gemini_status()
    if not status["configured"]:
        return build_local_statistical_summary(summary)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = status["model"]

    # Strictly sanitized aggregate-only payload (no raw sequences, no file contents)
    sanitized_payload = {
        "selectedFileCount": int(summary.get("selectedFileCount", 0)),
        "totalRecords": int(summary.get("totalRecords", 0)),
        "validRecords": int(summary.get("validRecords", 0)),
        "missingRecords": int(summary.get("missingRecords", 0)),
        "invalidRecords": int(summary.get("invalidRecords", 0)),
        "duplicateRecords": int(summary.get("duplicateRecords", 0)),
        "completenessPercent": float(summary.get("completenessPercent", 0.0)),
        "dateSpan": str(summary.get("dateSpan", "Unavailable")),
        "yearDistribution": summary.get("yearDistribution", {}),
        "formatDistribution": summary.get("formatDistribution", {}),
    }

    prompt = (
        "You are a scientific data-quality analyst for BioScope (Nipah Research Atlas). "
        "Analyze ONLY the sanitized aggregate dataset statistics JSON below. "
        "Do NOT predict pathogen mutations, immune escape, infectivity, receptor affinity, or organ targeting. "
        "Every number you cite MUST exactly match the input JSON. "
        "Return ONLY valid JSON with keys: executive_summary (string), data_quality (string), "
        "historical_coverage (string), consistency_observations (string[]), recommendations (string[]), "
        "limitations (string[]), software_improvements (string[]).\n\n"
        f"STATS:\n{json.dumps(sanitized_payload)}"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.2,
                        "responseMimeType": "application/json",
                    },
                },
            )
            if resp.status_code != 200:
                fb = build_local_statistical_summary(sanitized_payload)
                fb["fallback_reason"] = f"Gemini API returned HTTP {resp.status_code}."
                return fb

            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            parsed = json.loads(text)
            if not isinstance(parsed, dict) or not parsed.get("executive_summary"):
                raise ValueError("Incomplete structured JSON returned by Gemini.")

            return {
                "source": "gemini",
                "source_label": f"Gemini ({model})",
                "model": model,
                "fallback_reason": None,
                "executive_summary": str(parsed.get("executive_summary", "")),
                "data_quality": str(parsed.get("data_quality", "")),
                "historical_coverage": str(parsed.get("historical_coverage", "")),
                "consistency_observations": [str(x) for x in parsed.get("consistency_observations", [])][:8],
                "recommendations": [str(x) for x in parsed.get("recommendations", [])][:8],
                "limitations": [str(x) for x in parsed.get("limitations", [])][:6],
                "software_improvements": [str(x) for x in parsed.get("software_improvements", [])][:6],
            }
    except Exception as exc:
        fb = build_local_statistical_summary(sanitized_payload)
        fb["fallback_reason"] = f"Gemini unavailable ({type(exc).__name__})."
        return fb
