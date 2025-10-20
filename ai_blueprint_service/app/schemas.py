from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class JobStatus(str, Enum):
    pending = "pending"
    processing = "processing"
    completed = "completed"
    failed = "failed"


class BlueprintMetadata(BaseModel):
    project_id: str
    blueprint_id: str
    source: str = Field(
        default="s3", description="Source type: s3 | upload | local (for tests)"
    )
    s3_uri: Optional[str] = None
    s3_bucket: Optional[str] = None
    s3_key: Optional[str] = None
    local_path: Optional[str] = Field(
        default=None, description="Local path for tests/samples when source=local"
    )
    features: Optional[List[str]] = None


class ParseOptions(BaseModel):
    provider: str = Field(default="mock", description="OCR/CV provider to use")
    accuracy_threshold: float = Field(
        default=0.8,
        ge=0.0,
        le=1.0,
        description="Minimum confidence threshold to auto-approve without manual review",
    )
    idempotency_key: Optional[str] = Field(
        default=None,
        description="Client-provided idempotency key to de-duplicate retries",
    )


class ParseRequest(BaseModel):
    metadata: BlueprintMetadata
    options: ParseOptions = Field(default_factory=ParseOptions)


class TakeoffItem(BaseModel):
    type: str
    label: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    dimensions: Optional[Dict[str, float]] = None
    confidence: Optional[float] = None


class ParseResult(BaseModel):
    requires_manual_review: bool
    notes: List[str] = Field(default_factory=list)
    items: List[TakeoffItem] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ParseResponse(BaseModel):
    job_id: str
    status: JobStatus
    result: Optional[ParseResult] = None
    error: Optional[str] = None


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    result: Optional[ParseResult] = None
    error: Optional[str] = None
