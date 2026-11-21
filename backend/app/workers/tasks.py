import datetime
import logging
import threading
from pathlib import Path
from typing import Any, Dict, Optional

from app.core.config import settings
from app.core.storage import job_state_manager, storage_manager
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


def _make_progress_updater(job_id: str):
    def update(progress: int, message: str):
        job_state_manager.update_job(
            job_id,
            {"progress": progress, "message": message, "status": "processing"},
        )
    return update


@celery_app.task(name="app.workers.tasks.download_media_task", bind=True)
def download_media_task(
    self,
    job_id: str,
    url: str,
    mode: str = "video_mp4",
    quality: str = "1080p",
    audio_bitrate: str = "320k",
):
    """Async task for downloading media (Video, Audio, Gallery/Photos)."""
    logger.info(f"Starting download task for job {job_id} ({mode}) from {url}")
    job_dir = storage_manager.get_job_dir(job_id, create=True)
    updater = _make_progress_updater(job_id)

    try:
        updater(5, "Resolving media streams...")

        if mode == "photo":
            from app.services.downloader.gallery_service import gallery_service
            output_file = gallery_service.download_gallery(
                url=url, output_dir=job_dir, progress_callback=updater
            )
        else:
            from app.services.downloader.ytdlp_service import ytdlp_service
            output_file = ytdlp_service.download_media(
                url=url,
                output_dir=job_dir,
                mode=mode,
                quality=quality,
                audio_bitrate=audio_bitrate,
                progress_callback=updater,
            )

        if not output_file.exists():
            raise FileNotFoundError("Expected download payload file missing on disk.")

        size_bytes = output_file.stat().st_size
        ttl = settings.FILE_TTL_SECONDS
        expires_at = (datetime.datetime.utcnow() + datetime.timedelta(seconds=ttl)).isoformat() + "Z"

        job_state_manager.update_job(
            job_id,
            {
                "status": "completed",
                "progress": 100,
                "message": "Media download ready.",
                "result": {
                    "filename": output_file.name,
                    "size_bytes": size_bytes,
                    "download_url": f"{settings.API_V1_PREFIX}/files/{job_id}",
                    "expires_at": expires_at,
                },
                "error": None,
            },
        )
        logger.info(f"Download task {job_id} completed successfully.")

    except Exception as exc:
        logger.error(f"Download task {job_id} encountered failure: {exc}", exc_info=True)
        job_state_manager.update_job(
            job_id,
            {
                "status": "failed",
                "progress": 0,
                "message": "Download failed.",
                "error": str(exc),
            },
        )


@celery_app.task(name="app.workers.tasks.convert_file_task", bind=True)
def convert_file_task(
    self,
    job_id: str,
    original_filename: str,
    target_format: str,
    options: Optional[Dict[str, Any]] = None,
):
    """Async task for converting uploaded files."""
    logger.info(f"Starting conversion task for job {job_id} -> {target_format}")
    job_dir = storage_manager.get_job_dir(job_id, create=True)
    updater = _make_progress_updater(job_id)

    try:
        updater(5, "Scanning input file payload...")

        # Find input file inside job directory
        input_files = [f for f in job_dir.iterdir() if f.is_file() and f.name.startswith("input_")]
        if not input_files:
            raise FileNotFoundError("Input file payload not found in storage.")

        input_file = input_files[0]
        src_ext = input_file.suffix.lower().lstrip(".")
        target_ext = target_format.lower().lstrip(".")

        from app.services.converter.registry import get_category_for_ext
        category = get_category_for_ext(src_ext)

        # Formulate output filename
        stem = Path(original_filename).stem
        output_file = job_dir / f"result_{stem}.{target_ext}"

        if category in ("video", "audio"):
            from app.services.converter.media_engine import media_engine
            media_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        elif category == "image":
            from app.services.converter.image_engine import image_engine
            image_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        elif category in ("doc", "document", "presentation"):
            from app.services.converter.doc_engine import doc_engine
            doc_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                job_id=job_id,
                options=options,
                progress_callback=updater,
            )
        elif category == "spreadsheet_data":
            if src_ext in ("json", "yaml", "yml", "toml", "csv") and target_ext in ("json", "yaml", "yml", "toml", "csv", "txt"):
                from app.services.converter.data_engine import data_engine
                data_engine.convert(
                    input_file=input_file,
                    output_file=output_file,
                    target_format=target_ext,
                    options=options,
                    progress_callback=updater,
                )
            else:
                from app.services.converter.doc_engine import doc_engine
                doc_engine.convert(
                    input_file=input_file,
                    output_file=output_file,
                    target_format=target_ext,
                    job_id=job_id,
                    options=options,
                    progress_callback=updater,
                )
        elif category == "archive":
            from app.services.converter.archive_engine import archive_engine
            archive_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        elif category == "font":
            from app.services.converter.font_engine import font_engine
            font_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        elif category == "ebook":
            from app.services.converter.ebook_engine import ebook_engine
            ebook_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        elif category == "3d_cad":
            from app.services.converter.cad_engine import cad_engine
            cad_engine.convert(
                input_file=input_file,
                output_file=output_file,
                target_format=target_ext,
                options=options,
                progress_callback=updater,
            )
        else:
            raise ValueError(f"Unsupported file type extension '{src_ext}'.")

        if not output_file.exists():
            raise FileNotFoundError("Conversion finished but output file was not found.")

        size_bytes = output_file.stat().st_size
        ttl = settings.FILE_TTL_SECONDS
        expires_at = (datetime.datetime.utcnow() + datetime.timedelta(seconds=ttl)).isoformat() + "Z"

        job_state_manager.update_job(
            job_id,
            {
                "status": "completed",
                "progress": 100,
                "message": "Conversion completed.",
                "result": {
                    "filename": f"{stem}.{target_ext}",
                    "size_bytes": size_bytes,
                    "download_url": f"{settings.API_V1_PREFIX}/files/{job_id}",
                    "expires_at": expires_at,
                },
                "error": None,
            },
        )
        logger.info(f"Conversion task {job_id} completed successfully.")

    except Exception as exc:
        logger.error(f"Conversion task {job_id} encountered failure: {exc}", exc_info=True)
        job_state_manager.update_job(
            job_id,
            {
                "status": "failed",
                "progress": 0,
                "message": "Conversion failed.",
                "error": str(exc),
            },
        )


@celery_app.task(name="app.workers.tasks.cleanup_expired_files_task")
def cleanup_expired_files_task():
    """Periodic task executed by Celery Beat to clean up expired jobs."""
    cleaned = storage_manager.cleanup_expired_jobs()
    logger.info(f"Auto-cleanup beat executed: removed {cleaned} expired job directory(ies).")
    return cleaned


def dispatch_async_job(task_func, *args, **kwargs):
    """
    Dispatch task to Celery queue if Redis is connected,
    or run in background thread for standalone / non-broker execution.
    """
    client = job_state_manager.get_redis()
    if client:
        try:
            task_func.delay(*args, **kwargs)
            return
        except Exception as e:
            logger.warning(f"Could not dispatch to Celery broker, fallback to thread: {e}")

    # Fallback to background thread
    t = threading.Thread(target=task_func, args=args, kwargs=kwargs, daemon=True)
    t.start()
