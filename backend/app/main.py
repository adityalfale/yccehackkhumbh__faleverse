import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.database import init_db, record_upload_log, list_upload_logs
from app.schemas.models import (
    UploadValidationResponse,
    MCPAskRequest,
    MCPAskResponse,
    SyntheticEvalResponse,
    PDFReportRequest,
)
from app.validators.upload_validator import validate_untrusted_upload, MAX_UPLOAD_BYTES
from app.mcp.server import answer_mcp_query, MCP_TOOLS_MANIFEST, WHO_SUMMARY, GLOSSARY
from app.services.evaluation import compute_synthetic_demo_evaluation
from app.reports.pdf_generator import generate_pdf_report
from app.routes.genetic_analysis import router as genetic_router
from app.routes.ml_training import router as ml_router
from app.routes.structures import router as structures_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="BioScope API",
    version="1.0.0",
    description=(
        "Backend API & read-only MCP server for BioScope — Interactive Nipah Research "
        "and Immersive Visualization Platform. Performs zero pathogen prediction."
    ),
    lifespan=lifespan,
)
app.include_router(genetic_router)
app.include_router(ml_router)
app.include_router(structures_router)

origins_env = os.getenv(
    "BIOSCOPE_ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,https://localhost:5173",
)
origins = [o.strip() for o in origins_env.split(",") if o.strip()]
for vercel_host_var in ("VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
    host = os.getenv(vercel_host_var, "").strip()
    if host:
        full_origin = host if host.startswith("https://") else f"https://{host}"
        if full_origin not in origins:
            origins.append(full_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "bioscope-api",
        "case_study": "Nipah virus (NiV)",
        "mcp_ready": True,
        "prediction_models_loaded": False,
    }


@app.get("/api/public-health/overview")
def public_health_overview():
    return WHO_SUMMARY


@app.post("/api/uploads/validate", response_model=UploadValidationResponse)
async def validate_upload(file: UploadFile = File(...)):
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds 10 MB safety limit.")
    res = validate_untrusted_upload(file.filename or "upload", raw)
    record_upload_log(
        filename=res["filename"],
        file_type=res["file_type"],
        size_bytes=res["size_bytes"],
        validation_status=res["validation_status"],
        record_count=res["record_count"],
        valid_count=res["valid_count"],
        missing_count=res["missing_count"],
        duplicate_count=res["duplicate_count"],
        invalid_count=res["invalid_count"],
        messages=res["messages"],
    )
    return UploadValidationResponse(**res)


@app.get("/api/uploads/history")
def uploads_history(limit: int = 50):
    return {"logs": list_upload_logs(min(limit, 200))}


@app.post("/api/evaluation/synthetic-demo", response_model=SyntheticEvalResponse)
def run_synthetic_eval():
    return SyntheticEvalResponse(**compute_synthetic_demo_evaluation())


@app.post("/api/reports/pdf")
def export_pdf(req: PDFReportRequest):
    pdf_bytes = generate_pdf_report(
        validation_summary=req.validation_summary,
        evaluation=req.evaluation,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="BioScope_Report.pdf"'},
    )


# ============================================================
# Read-Only MCP Compatible Endpoints
# ============================================================
@app.get("/api/mcp/tools")
@app.get("/mcp/tools")
def mcp_tools():
    return {"protocol": "mcp-read-only-v1", "tools": MCP_TOOLS_MANIFEST}


@app.get("/api/mcp/glossary")
@app.get("/mcp/glossary")
def mcp_glossary():
    return {"entries": GLOSSARY}


@app.post("/api/mcp/ask", response_model=MCPAskResponse)
@app.post("/mcp/ask", response_model=MCPAskResponse)
def mcp_ask(req: MCPAskRequest):
    res = answer_mcp_query(
        question=req.question,
        page_context=req.page_context,
        dataset_summary=req.dataset_summary,
        evaluation_status=req.evaluation_status or "Not Evaluated",
    )
    return MCPAskResponse(**res)
