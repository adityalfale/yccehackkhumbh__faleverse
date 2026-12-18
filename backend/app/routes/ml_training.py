import json
import os
from typing import Any
import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from app.services.gemini_service import get_gemini_status
from app.services.ml_engine import (
    SUPPORTED_MODELS,
    build_eval_markdown,
    build_history_markdown,
    build_training_markdown,
    compare_runs,
    get_dataset_info,
    get_overview_stats,
    get_run_detail,
    list_runs,
    request_cancel,
    run_final_test,
    run_validation_tests,
    sanitize_params,
    start_training_async,
    start_training_sync,
)

router = APIRouter(prefix="/api/ml", tags=["ml-training"])


class TrainRequest(BaseModel):
    experimentName: str = Field(min_length=1, max_length=100)
    modelName: str
    trainPct: int = Field(default=73, ge=50, le=95)
    cvFolds: int = Field(default=5)
    randomSeed: int = Field(default=42, ge=0, le=999999)
    classBalancing: bool = False
    notes: str = Field(default="", max_length=600)
    params: dict[str, Any] = Field(default_factory=dict)


class CompareRequest(BaseModel):
    runIds: list[str]


class ValidationTestsRequest(BaseModel):
    selectedIds: list[str] | None = None


class ExplainRequest(BaseModel):
    runId: str


@router.get("/overview")
def ml_overview():
    return {
        "stats": get_overview_stats(),
        "dataset": {
            "version": get_dataset_info()["datasetVersion"],
            "totalRecords": get_dataset_info()["totalRecords"],
            "scope": "Synthetic Data Quality Classification",
        },
        "models": [{"id": k, "label": v} for k, v in SUPPORTED_MODELS.items()],
        "gemini": get_gemini_status(),
    }


@router.get("/dataset/info")
def ml_dataset_info():
    return get_dataset_info()


@router.post("/train")
def ml_start_train(req: TrainRequest):
    if req.modelName not in SUPPORTED_MODELS:
        raise HTTPException(status_code=400, detail=f"Unsupported model: {req.modelName}")
    if req.cvFolds not in (3, 5, 10):
        raise HTTPException(status_code=400, detail="cvFolds must be 3, 5, or 10.")
    try:
        clean_params = sanitize_params(req.modelName, req.params, req.classBalancing, req.randomSeed)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    config = {
        "experiment_name": req.experimentName.strip(),
        "model_name": req.modelName,
        "train_pct": req.trainPct,
        "cv_folds": req.cvFolds,
        "random_seed": req.randomSeed,
        "class_balancing": req.classBalancing,
        "notes": req.notes.strip(),
        "params": clean_params,
        "is_verification_run": False,
    }
    if os.getenv("VERCEL"):
        # Vercel serverless freezes background threads after HTTP return; run synchronously inside request
        result = start_training_sync(config)
        return {"runId": result["runId"], "status": result["status"]}

    run_id = start_training_async(config)
    return {"runId": run_id, "status": "preparing"}


@router.get("/runs")
def ml_list_runs():
    return {"runs": list_runs()}


@router.get("/runs/{run_id}")
def ml_get_run(run_id: str):
    detail = get_run_detail(run_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Experiment {run_id} not found.")
    return detail


@router.post("/runs/{run_id}/cancel")
def ml_cancel_run(run_id: str):
    ok = request_cancel(run_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Run not active or already finished.")
    return {"runId": run_id, "cancelRequested": True}


@router.post("/runs/{run_id}/test")
def ml_test_run(run_id: str):
    try:
        return run_final_test(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/compare")
def ml_compare(req: CompareRequest):
    try:
        return compare_runs(req.runIds)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/validation-tests")
def ml_validation_tests(req: ValidationTestsRequest):
    results = run_validation_tests(req.selectedIds)
    passed = sum(1 for r in results if r["status"] == "passed")
    return {
        "results": results,
        "total": len(results),
        "passed": passed,
        "failed": len(results) - passed,
        "passRate": round((passed / len(results)) * 100, 2) if results else 0.0,
    }


def _build_local_explanation(run: dict[str, Any]) -> dict[str, Any]:
    tr = run.get("trainAccuracy")
    va = run.get("valAccuracyMean")
    te = run.get("testAccuracy")
    prec = run.get("precision")
    rec = run.get("recall")
    gap = run.get("generalizationGap")
    base = run.get("majorityBaseline")

    def pct(x):
        return f"{x * 100:.2f}%" if x is not None else "Not Evaluated"

    overfit_note = "Not evaluated yet — run final held-out test to inspect generalization gap."
    if gap is not None:
        if gap > 0.08:
            overfit_note = f"Moderate-to-high generalization gap ({pct(gap)}): training accuracy materially exceeds test accuracy, suggesting potential overfitting to the training partition."
        elif gap > 0.03:
            overfit_note = f"Mild generalization gap ({pct(gap)}): slight drop from training to held-out data is normal on noisy synthetic data."
        else:
            overfit_note = f"Small generalization gap ({pct(gap)}): training and held-out test accuracy align closely."

    return {
        "source": "local_fallback",
        "source_label": "Local statistical explanation",
        "model": None,
        "summary": (
            f"{run['modelLabel']} ({run['runId']}) achieved {pct(tr)} training accuracy, "
            f"{pct(va)} mean {run['cvFolds']}-fold validation accuracy, and {pct(te)} held-out testing accuracy "
            f"(majority-class baseline: {pct(base)})."
        ),
        "overfitting_check": overfit_note,
        "precision_recall_note": (
            f"For positive class 'Requires Review': Precision = {pct(prec)}, Recall = {pct(rec)}. "
            "Precision measures how many flagged records actually required review; Recall measures how many true review cases were caught."
            if prec is not None and rec is not None
            else "Precision and Recall are Not Evaluated until the final held-out test is executed."
        ),
        "imbalance_and_limits": [
            "Synthetic dataset contains mild class imbalance (~35–40% 'Requires Review'), so Balanced Accuracy and F1 complement raw accuracy.",
            "Repeatedly testing on the same held-out partition does not improve model quality or constitute independent evidence.",
            "Scope is strictly non-biological administrative data-quality classification.",
        ],
    }


@router.post("/explain")
async def ml_explain(req: ExplainRequest):
    run = get_run_detail(req.runId)
    if not run:
        raise HTTPException(status_code=404, detail=f"Experiment {req.runId} not found.")

    status = get_gemini_status()
    if not status["configured"]:
        return _build_local_explanation(run)

    # Sanitized aggregate metrics only — zero raw records or biological files
    payload = {
        "runId": run["runId"],
        "modelLabel": run["modelLabel"],
        "trainPct": run["trainPct"],
        "testPct": run["testPct"],
        "cvFolds": run["cvFolds"],
        "trainAccuracy": run["trainAccuracy"],
        "valAccuracyMean": run["valAccuracyMean"],
        "valAccuracyStd": run["valAccuracyStd"],
        "testAccuracy": run["testAccuracy"],
        "balancedAccuracy": run["balancedAccuracy"],
        "precision": run["precision"],
        "recall": run["recall"],
        "f1": run["f1"],
        "auroc": run["auroc"],
        "majorityBaseline": run["majorityBaseline"],
        "generalizationGap": run["generalizationGap"],
        "evaluationCount": run.get("evaluationCount", 0),
    }

    prompt = (
        "You are an ML evaluation tutor explaining ONLY these sanitized aggregate metrics from a "
        "non-biological Synthetic Data Quality Classification demo (positive class = 'Requires Review'). "
        "Do NOT mention pathogen mutation prediction, Nipah infectivity, or fabricate any numbers. "
        "Every number must match the JSON exactly. Return ONLY valid JSON with keys: "
        "summary (string), overfitting_check (string), precision_recall_note (string), "
        "imbalance_and_limits (string[]).\n\n"
        f"METRICS:\n{json.dumps(payload)}"
    )

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{status['model']}:generateContent"
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
                },
            )
            if resp.status_code != 200:
                fb = _build_local_explanation(run)
                fb["source_label"] = f"Local statistical explanation (Gemini HTTP {resp.status_code})"
                return fb
            data = resp.json()
            text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            parsed = json.loads(text)
            return {
                "source": "gemini",
                "source_label": f"Gemini AI ({status['model']})",
                "model": status["model"],
                "summary": str(parsed.get("summary", "")),
                "overfitting_check": str(parsed.get("overfitting_check", "")),
                "precision_recall_note": str(parsed.get("precision_recall_note", "")),
                "imbalance_and_limits": [str(x) for x in parsed.get("imbalance_and_limits", [])],
            }
    except Exception:
        return _build_local_explanation(run)


@router.get("/reports/{kind}", response_class=PlainTextResponse)
def ml_report(kind: str, runId: str | None = None):
    if kind == "history":
        return PlainTextResponse(
            content=build_history_markdown(),
            headers={"Content-Disposition": 'attachment; filename="EXPERIMENT_HISTORY.md"'},
        )
    if not runId:
        raise HTTPException(status_code=400, detail="runId query parameter is required.")
    run = get_run_detail(runId)
    if not run:
        raise HTTPException(status_code=404, detail=f"Experiment {runId} not found.")
    if kind == "training":
        return PlainTextResponse(
            content=build_training_markdown(run),
            headers={"Content-Disposition": 'attachment; filename="MODEL_TRAINING_REPORT.md"'},
        )
    if kind == "eval":
        return PlainTextResponse(
            content=build_eval_markdown(run),
            headers={"Content-Disposition": 'attachment; filename="EVAL_REPORT.md"'},
        )
    raise HTTPException(status_code=404, detail="Unknown report type.")
