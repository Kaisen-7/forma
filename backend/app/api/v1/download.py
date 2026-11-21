import uuid
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, Query, status

from app.core.security import validate_safe_url
from app.core.storage import job_state_manager
from app.schemas.download import (
    DownloadStartRequest,
    DownloadStartResponse,
    PlatformDetectRequest,
    PlatformDetectResponse,
    ProbeRequest,
    ProbeResponse,
    SearchResponse,
)
from app.services.downloader.platform_detector import platform_detector
from app.services.downloader.ytdlp_service import ytdlp_service
from app.workers.tasks import dispatch_async_job, download_media_task

router = APIRouter(prefix="/download", tags=["Downloader"])


@router.get("/search", response_model=SearchResponse)
async def search_youtube_media(
    query: str = Query(..., min_length=1, max_length=200, description="Search keyword for YouTube"),
    limit: int = Query(10, ge=1, le=25, description="Maximum number of search results"),
):
    """
    Search YouTube videos and music tracks by keyword using yt-dlp flat extractor.
    """
    try:
        results = ytdlp_service.search_youtube(query=query, limit=limit)
        return SearchResponse(query=query, count=len(results), results=results)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"YouTube search error: {str(e)}",
        )


@router.get("/platforms", response_model=List[Dict[str, Any]])
async def get_supported_platforms():
    """
    Get full catalog of supported download platforms grouped by category.
    """
    return platform_detector.get_all_categories()


@router.post("/detect", response_model=PlatformDetectResponse)
async def detect_url_platform(request: PlatformDetectRequest):
    """
    Lightweight fast endpoint to detect platform details from a URL without probing media.
    """
    detected = platform_detector.detect(request.url)
    if detected:
        return PlatformDetectResponse(matched=True, platform=detected)
    return PlatformDetectResponse(matched=False, platform=None)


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

    # 1. First run regex platform detection
    detected = platform_detector.detect(safe_url)

    try:
        info = ytdlp_service.probe_url(safe_url)

        # Enhance response with catalog knowledge
        if detected:
            info["detected_platform_name"] = detected.get("name")
            info["detected_engine"] = detected.get("recommended_engine")
            info["supported_outputs"] = detected.get("supported_outputs", [])
            # If ytdlp returned a generic or unknown platform, use detected id
            if info.get("platform") in ("generic", "web", "unknown"):
                info["platform"] = detected.get("id", info["platform"])
        else:
            info["detected_platform_name"] = info.get("platform", "").capitalize()
            info["detected_engine"] = "yt-dlp"
            info["supported_outputs"] = ["mp4", "mp3"]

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
    job_state_manager.init_job(
        job_id=job_id,
        meta={
            "type": "download",
            "url": safe_url,
            "mode": request.mode,
            "quality": request.quality,
            "audio_bitrate": request.audio_bitrate,
        },
    )

    # Dispatch Celery async task or fall back to threading
    dispatch_async_job(
        download_media_task,
        job_id,
        safe_url,
        request.mode,
        request.quality,
        request.audio_bitrate,
    )

    return DownloadStartResponse(job_id=job_id, status="queued")
