from __future__ import annotations

import json
import logging
import os
import time
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException

from .auth import require_service_token
from .logging_config import configure_logging
from .ocr.mock import MockOCRProvider
from .schemas import (
    BlueprintMetadata,
    JobStatus,
    JobStatusResponse,
    ParseOptions,
    ParseRequest,
    ParseResponse,
    ParseResult,
    TakeoffItem,
)
from .storage import S3Client, read_local

logger = logging.getLogger(__name__)

router = APIRouter()

DATA_DIR = Path(os.getenv("DATA_DIR", Path(__file__).resolve().parent.parent / "data"))
JOBS_DIR = DATA_DIR / "jobs"
JOBS_DIR.mkdir(parents=True, exist_ok=True)


# Simple file-based job store for idempotency and retry safety

def _job_path(job_id: str) -> Path:
    return JOBS_DIR / f"{job_id}.json"


def _save_job(job: dict) -> None:
    path = _job_path(job["job_id"])  # type: ignore[index]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(job, f)


def _load_job(job_id: str) -> Optional[dict]:
    path = _job_path(job_id)
    if not path.exists():
        return None
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _find_job_by_idempotency(idempotency_key: str) -> Optional[dict]:
    for p in JOBS_DIR.glob("*.json"):
        try:
            with open(p, "r", encoding="utf-8") as f:
                job = json.load(f)
                if job.get("idempotency_key") == idempotency_key:
                    return job
        except Exception:
            continue
    return None


@router.get("/healthz")
async def healthz():
    return {"status": "ok"}


@router.get("/readyz")
async def readyz():
    # Basic readiness check: data dir writable
    try:
        test_file = DATA_DIR / ".ready"
        test_file.write_text("ok", encoding="utf-8")
        test_file.unlink(missing_ok=True)
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))
    return {"status": "ready"}


@router.post("/v1/parse", response_model=ParseResponse, dependencies=[Depends(require_service_token)])
async def parse_blueprint(req: ParseRequest) -> ParseResponse:
    configure_logging()  # Configure logging on first request if not already

    # Idempotency handling
    if req.options.idempotency_key:
        existing = _find_job_by_idempotency(req.options.idempotency_key)
        if existing:
            return ParseResponse(**existing)

    job_id = str(uuid.uuid4())
    job_record = {
        "job_id": job_id,
        "status": JobStatus.processing.value,
        "created_at": time.time(),
        "updated_at": time.time(),
        "idempotency_key": req.options.idempotency_key,
        "result": None,
        "error": None,
    }
    _save_job(job_record)

    try:
        # Fetch content
        content: Optional[bytes] = None
        if req.metadata.source == "s3":
            s3_client = S3Client()
            if req.metadata.s3_uri:
                content = s3_client.get_object_bytes(s3_uri=req.metadata.s3_uri)
            else:
                content = s3_client.get_object_bytes(
                    bucket=req.metadata.s3_bucket, key=req.metadata.s3_key
                )
        elif req.metadata.source == "local":
            if not req.metadata.local_path:
                raise HTTPException(status_code=400, detail="local_path is required for source=local")
            content = read_local(req.metadata.local_path)
        else:
            raise HTTPException(status_code=400, detail="Unsupported source type")

        # Select provider
        provider_name = req.options.provider.lower()
        if provider_name == "mock":
            provider = MockOCRProvider()
        else:
            # Unsupported provider in this environment
            raise HTTPException(status_code=400, detail=f"Unsupported provider: {provider_name}")

        # Analyze
        ocr_result = provider.analyze(
            content,
            metadata={
                "project_id": req.metadata.project_id,
                "blueprint_id": req.metadata.blueprint_id,
                "features": req.metadata.features or [],
            },
        )

        # Transform into ParseResult
        items = [TakeoffItem(**i) for i in ocr_result.items]
        # Determine if manual review required based on confidence threshold
        min_conf = req.options.accuracy_threshold
        if any(((i.confidence or 0.0) < min_conf) for i in items):
            requires_manual = True
            review_note = f"One or more items below confidence threshold {min_conf}."
        else:
            requires_manual = ocr_result.requires_manual_review
            review_note = None
        notes = list(ocr_result.notes)
        if review_note:
            notes.append(review_note)

        result = ParseResult(
            requires_manual_review=requires_manual,
            notes=notes,
            items=items,
            metadata={
                "project_id": req.metadata.project_id,
                "blueprint_id": req.metadata.blueprint_id,
                "provider": provider_name,
            },
        )

        job_record.update({
            "status": JobStatus.completed.value,
            "updated_at": time.time(),
            "result": json.loads(result.model_dump_json()),
        })
        _save_job(job_record)
        return ParseResponse(**job_record)

    except HTTPException:
        # Pass FastAPI HTTPException as-is after recording
        job_record.update({
            "status": JobStatus.failed.value,
            "updated_at": time.time(),
            "error": "HTTP error",
        })
        _save_job(job_record)
        raise
    except Exception as e:
        logger.exception("parse_failed", extra={"job_id": job_id})
        job_record.update({
            "status": JobStatus.failed.value,
            "updated_at": time.time(),
            "error": str(e),
        })
        _save_job(job_record)
        raise HTTPException(status_code=500, detail="Internal error")


@router.get("/v1/jobs/{job_id}", response_model=JobStatusResponse, dependencies=[Depends(require_service_token)])
async def get_job(job_id: str) -> JobStatusResponse:
    job = _load_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return JobStatusResponse(**job)
