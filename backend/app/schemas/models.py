from pydantic import BaseModel, Field
from typing import Any, Optional


class UploadValidationResponse(BaseModel):
    filename: str
    file_type: str
    size_bytes: int
    validation_status: str
    record_count: int
    valid_count: int
    missing_count: int
    duplicate_count: int
    invalid_count: int
    messages: list[str]
    disclaimer: str = "Untrusted file inspected safely as data only. Never executed."


class MCPAskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=600)
    page_context: str = Field(default="/dashboard", max_length=120)
    dataset_summary: Optional[dict[str, Any]] = None
    evaluation_status: Optional[str] = "Not Evaluated"


class MCPAskResponse(BaseModel):
    answer: str
    tool_used: str
    source: str
    read_only: bool = True


class SyntheticEvalResponse(BaseModel):
    label: str
    method: str
    sample_size: int
    auroc: float
    recall: float
    precision: float
    f1: float
    random_baseline: float
    computed_at: str
    disclaimer: str


class PDFReportRequest(BaseModel):
    validation_summary: Optional[dict[str, Any]] = None
    evaluation: Optional[dict[str, Any]] = None
