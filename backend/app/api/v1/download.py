import mimetypes
import shutil
import tempfile
import uuid
from pathlib import Path
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.core.config import settings
from app.core.security import sanitize_filename, validate_safe_url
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


@router.post("/file")
async def download_media_file_sync(request: DownloadStartRequest):
    """
    Synchronous single-request media download endpoint via yt-dlp.
    Enforces anti-SSRF validation and a 150 MB size cap for Vercel Lite.
    """
    if request.mode == "photo":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Photo/gallery downloads are not available in Vercel Lite. Use Docker full mode.",
        )

    if request.mode not in ("video_mp4", "audio_mp3"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported download mode '{request.mode}'. Allowed: video_mp4, audio_mp3.",
        )

    try:
        safe_url = validate_safe_url(request.url)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    max_mb = settings.LITE_MAX_DOWNLOAD_MB
    max_bytes = max_mb * 1024 * 1024
    tmpdir = tempfile.mkdtemp(prefix="forma_dl_")

    try:
        output_file = ytdlp_service.download_media(
            url=safe_url,
            output_dir=Path(tmpdir),
            mode=request.mode,
            quality=request.quality or "1080p",
            audio_bitrate=request.audio_bitrate or "320k",
            max_filesize_bytes=max_bytes,
        )

        if not output_file.exists():
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Download completed but output file was not found.",
            )

        if output_file.stat().st_size > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File media melebihi batas maksimal {max_mb} MB / Downloaded media exceeds the {max_mb} MB limit.",
            )

        raw_name = output_file.name
        if raw_name.startswith("result_"):
            raw_name = raw_name[len("result_"):]
        clean_name = sanitize_filename(raw_name)

        mime_type, _ = mimetypes.guess_type(clean_name)
        return FileResponse(
            path=str(output_file),
            filename=clean_name,
            media_type=mime_type or "application/octet-stream",
            headers={"Cache-Control": "no-store"},
            background=BackgroundTask(shutil.rmtree, tmpdir, True),
        )
    except HTTPException:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise
    except Exception as e:
        shutil.rmtree(tmpdir, ignore_errors=True)
        err_msg = str(e)
        lower_err = err_msg.lower()
        if "max-filesize" in lower_err or "max_filesize" in lower_err or "file is larger" in lower_err:
            raise HTTPException(
                status_code=413,
                detail=f"File media melebihi batas maksimal {max_mb} MB / Media exceeds the {max_mb} MB Vercel Lite limit.",
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Media download failed: {err_msg}",
        )


if not settings.LITE_MODE:
    from app.core.storage import job_state_manager
    from app.workers.tasks import dispatch_async_job, download_media_task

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
