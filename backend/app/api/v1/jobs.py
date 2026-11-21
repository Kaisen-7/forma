import mimetypes
from pathlib import Path
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.core.storage import job_state_manager, storage_manager
from app.schemas.job import JobResponse, JobResult

router = APIRouter(tags=["Jobs & File Delivery"])


@router.get("/jobs/{job_id}", response_model=JobResponse)
async def get_job_status(job_id: str):
    """
    Retrieve live processing status and result details of a job.
    """
    job = job_state_manager.get_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job '{job_id}' not found or expired.",
        )

    res_data = job.get("result")
    result_obj = None
    if isinstance(res_data, dict):
        result_obj = JobResult(
            filename=res_data.get("filename", "output_file"),
            size_bytes=int(res_data.get("size_bytes", 0)),
            download_url=res_data.get("download_url", f"/api/v1/files/{job_id}"),
            expires_at=res_data.get("expires_at"),
        )

    return JobResponse(
        job_id=job_id,
        status=job.get("status", "processing"),
        progress=int(job.get("progress", 0)),
        message=job.get("message"),
        result=result_obj,
        error=job.get("error"),
    )


@router.get("/files/{job_id}")
@router.get("/jobs/{job_id}/download")
async def download_job_result(job_id: str):
    """
    Download the converted or retrieved media file for a completed job.
    """
    file_path = storage_manager.get_job_result_file(job_id)
    if not file_path or not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Output file for job '{job_id}' not found or has been cleaned up.",
        )

    # Clean display filename
    clean_name = file_path.name
    if clean_name.startswith("result_"):
        clean_name = clean_name[len("result_"):]

    mime_type, _ = mimetypes.guess_type(clean_name)
    if not mime_type:
        mime_type = "application/octet-stream"

    return FileResponse(
        path=file_path,
        filename=clean_name,
        media_type=mime_type,
        headers={
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache",
        },
    )


@router.delete("/jobs/{job_id}")
async def cancel_or_delete_job(job_id: str):
    """
    Cancel an in-flight job and immediately purge associated temporary files.
    """
    storage_manager.delete_job_dir(job_id)
    job_state_manager.delete_job(job_id)

    return {"status": "deleted", "job_id": job_id}
