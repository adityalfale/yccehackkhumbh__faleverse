from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.services.protein_structure import (
    MAX_PDB_BYTES,
    get_demo_structure_metadata,
    list_demo_structures,
    resolve_demo_structure_path,
    validate_pdb_bytes,
)

router = APIRouter(prefix="/api/structures", tags=["protein-structures"])


@router.get("")
def get_structures():
    """List allowlisted demonstration protein structures and live metadata."""
    return {
        "structures": list_demo_structures(),
        "ai_inference_enabled": False,
        "note": (
            "Demonstration structures are experimentally determined files from RCSB PDB. "
            "No live ESMFold or pathogen prediction inference is performed by this API."
        ),
    }


@router.get("/{structure_id}/metadata")
def get_structure_metadata(structure_id: str):
    """Retrieve metadata for a specific allowlisted demonstration structure."""
    meta = get_demo_structure_metadata(structure_id)
    if not meta:
        raise HTTPException(
            status_code=404,
            detail=f"Demonstration structure '{structure_id}' is not available.",
        )
    return meta


@router.get("/{structure_id}/download")
def download_structure(structure_id: str):
    """Download an allowlisted PDB demonstration file safely."""
    resolved = resolve_demo_structure_path(structure_id)
    if not resolved:
        raise HTTPException(
            status_code=404,
            detail=f"Demonstration structure '{structure_id}' is not available.",
        )
    meta, path = resolved
    return FileResponse(
        path=str(path),
        media_type="chemical/x-pdb",
        filename=meta["filename"],
        headers={"X-Content-Type-Options": "nosniff"},
    )


@router.post("/validate")
async def validate_structure_upload(file: UploadFile = File(...)):
    """Validate an uploaded PDB file strictly as structural text data."""
    raw = await file.read(MAX_PDB_BYTES + 1)
    if len(raw) > MAX_PDB_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Uploaded PDB file exceeds the {MAX_PDB_BYTES // (1024 * 1024)} MB safety limit.",
        )
    result = validate_pdb_bytes(file.filename or "upload.pdb", raw)
    return result
