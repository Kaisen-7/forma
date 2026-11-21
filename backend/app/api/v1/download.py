import uuid
from fastapi import APIRouter, HTTPException, status

from app.core.security import validate_safe_url
from app.core.storage import job_state_manager
from app.schemas.download import (
    DownloadStartRequest,
    DownloadStartResponse,
    ProbeRequest,
    ProbeResponse,
)
from app.services.downloader.ytdlp_service import ytdlp_service
from app.workers.tasks import dispatch_async_job, download_media_task

router = APIRouter(prefix="/download", tags=["Downloader"])


@router.post("/probe", response_model=ProbeResponse)
async def probe_media_url(request: ProbeRequest):
    """
    Probe media URL metadata safely without downloading the full asset.
    """
    try:
        safe_url = validate_safe_url(request.url)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    try:
        info = ytdlp_service.probe_url(safe_url)
        return ProbeResponse(**info)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to inspect media URL: {str(e)}",
        )


@router.post(
    "/start",
    response_model=DownloadStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_media_download(request: DownloadStartRequest):
    """
    Enqueue an asynchronous media download task.
    """
    try:
        safe_url = validate_safe_url(request.url)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    job_id = f"job_{uuid.uuid4().hex[:8]}"

    # Initial state record
    job_state_manager.set_job(
        job_id,
        {
            "job_id": job_id,
            "status": "queued",
            "progress": 0,
            "message": "Enqueued for stream retrieval...",
            "target_format": request.mode,
            "created_at": None,
        },
    )

    # Dispatch to worker
    dispatch_async_job(
        download_media_task,
        job_id=job_id,
        url=safe_url,
        mode=request.mode,
        quality=request.quality or "1080p",
        audio_bitrate=request.audio_bitrate or "320k",
    )

    return DownloadStartResponse(job_id=job_id, status="queued")
