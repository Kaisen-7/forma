import json
import uuid
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.core.config import settings
from app.core.security import sanitize_filename
from app.core.storage import job_state_manager, storage_manager
from app.schemas.convert import ConvertStartResponse
from app.services.converter.registry import (
    get_available_targets,
    is_conversion_supported,
    normalize_ext,
)
from app.workers.tasks import convert_file_task, dispatch_async_job

router = APIRouter(prefix="/convert", tags=["Converter"])


@router.post(
    "/start",
    response_model=ConvertStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_file_conversion(
    file: UploadFile = File(...),
    target_format: str = Form(...),
    options: Optional[str] = Form(None),
):
    """
    Accept an uploaded file and target format, enqueueing an asynchronous conversion job.
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file must have a filename.",
        )

    sanitized_name = sanitize_filename(file.filename)
    src_ext = Path(sanitized_name).suffix.lstrip(".")
    target_format_clean = normalize_ext(target_format)

    if not src_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File has no detectable extension.",
        )

    if not is_conversion_supported(src_ext, target_format_clean):
        allowed = get_available_targets(src_ext)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Conversion from '.{src_ext}' to '.{target_format_clean}' is not supported. "
                f"Allowed target formats: {', '.join(allowed) if allowed else 'None'}"
            ),
        )

    # Parse options JSON if provided
    parsed_options = {}
    if options:
        try:
            parsed_options = json.loads(options)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed options JSON string.",
            )

    job_id = f"job_{uuid.uuid4().hex[:8]}"
    job_dir = storage_manager.get_job_dir(job_id, create=True)
    input_path = job_dir / f"input_{sanitized_name}"

    # Stream upload to disk while enforcing max file size
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    total_written = 0
    chunk_size = 1024 * 1024  # 1 MB chunks

    try:
        with open(input_path, "wb") as f:
            while chunk := await file.read(chunk_size):
                total_written += len(chunk)
                if total_written > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"File exceeds maximum size of {settings.MAX_FILE_SIZE_MB} MB.",
                    )
                f.write(chunk)
    except HTTPException:
        storage_manager.delete_job_dir(job_id)
        raise
    except Exception as e:
        storage_manager.delete_job_dir(job_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store uploaded file: {str(e)}",
        )

    # Initial state record
    job_state_manager.set_job(
        job_id,
        {
            "job_id": job_id,
            "status": "queued",
            "progress": 0,
            "message": "Enqueued in processing pipeline...",
            "original_filename": sanitized_name,
            "target_format": target_format_clean,
            "size_bytes": total_written,
        },
    )

    # Dispatch to worker
    dispatch_async_job(
        convert_file_task,
        job_id=job_id,
        original_filename=sanitized_name,
        target_format=target_format_clean,
        options=parsed_options,
    )

    return ConvertStartResponse(
        job_id=job_id,
        original_filename=sanitized_name,
        target_format=target_format_clean,
        status="queued",
    )
