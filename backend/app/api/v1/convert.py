import json
import mimetypes
import shutil
import tempfile
import uuid
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.core.config import settings
from app.core.security import sanitize_filename
from app.schemas.convert import ConvertStartResponse
from app.services.converter.registry import (
    extract_ext,
    extract_stem,
    get_available_targets,
    get_category_for_ext,
    get_lite_available_targets,
    get_lite_category,
    is_conversion_supported,
    is_lite_conversion_supported,
    normalize_ext,
)

router = APIRouter(prefix="/convert", tags=["Converter"])


def _run_conversion_sync(
    input_path: Path,
    output_path: Path,
    src_ext: str,
    target_format: str,
    options: dict,
    lite_mode: bool,
) -> Path:
    """Execute file conversion synchronously in the current request workspace."""
    if lite_mode:
        category = get_lite_category(src_ext)
        if category == "image":
            from app.services.converter.image_engine import image_engine

            return image_engine.convert(input_path, output_path, target_format, options=options)
        if category == "data":
            from app.services.converter.data_engine import data_engine

            return data_engine.convert(input_path, output_path, target_format, options=options)
        if category == "archive":
            from app.services.converter.archive_engine import archive_engine

            lite_opts = {
                **options,
                "max_uncompressed_bytes": 50 * 1024 * 1024,
                "max_files": 1000,
                "allow_7z": False,
            }
            return archive_engine.convert(input_path, output_path, target_format, options=lite_opts)
        if category == "font":
            from app.services.converter.font_engine import font_engine

            return font_engine.convert(input_path, output_path, target_format, options=options)
        if category in ("audio", "video"):
            from app.services.converter.media_engine import media_engine

            lite_opts = {**options, "timeout_seconds": min(int(options.get("timeout_seconds", 240)), 240)}
            return media_engine.convert(input_path, output_path, target_format, options=lite_opts)

        raise ValueError(
            f"Conversion from '.{src_ext}' to '.{target_format}' is not available in Vercel Lite. Use Docker full mode."
        )

    # Full mode dispatch
    category = get_category_for_ext(src_ext)
    if category in ("video", "audio"):
        from app.services.converter.media_engine import media_engine

        return media_engine.convert(input_path, output_path, target_format, options=options)
    if category == "image":
        from app.services.converter.image_engine import image_engine

        return image_engine.convert(input_path, output_path, target_format, options=options)
    if category in ("doc", "document", "presentation"):
        from app.services.converter.doc_engine import doc_engine

        return doc_engine.convert(input_path, output_path, target_format, job_id="sync", options=options)
    if category == "spreadsheet_data":
        if src_ext in ("json", "yaml", "yml", "toml", "csv", "tsv", "txt", "md") and target_format in (
            "json",
            "yaml",
            "yml",
            "toml",
            "csv",
            "tsv",
            "txt",
            "md",
            "html",
        ):
            from app.services.converter.data_engine import data_engine

            return data_engine.convert(input_path, output_path, target_format, options=options)
        from app.services.converter.doc_engine import doc_engine

        return doc_engine.convert(input_path, output_path, target_format, job_id="sync", options=options)
    if category == "archive":
        from app.services.converter.archive_engine import archive_engine

        return archive_engine.convert(input_path, output_path, target_format, options=options)
    if category == "font":
        from app.services.converter.font_engine import font_engine

        return font_engine.convert(input_path, output_path, target_format, options=options)
    if category == "ebook":
        from app.services.converter.ebook_engine import ebook_engine

        return ebook_engine.convert(input_path, output_path, target_format, options=options)
    if category == "3d_cad":
        from app.services.converter.cad_engine import cad_engine

        return cad_engine.convert(input_path, output_path, target_format, options=options)

    raise ValueError(f"Unsupported file type extension '{src_ext}'.")


@router.post("")
async def convert_file_sync(
    file: UploadFile = File(...),
    target_format: str = Form(...),
    options: Optional[str] = Form(None),
):
    """
    Synchronous single-request file conversion endpoint (Vercel Lite primary path).
    Streams the converted file directly as an attachment and cleans up temp storage.
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file must have a filename.",
        )

    sanitized_name = sanitize_filename(file.filename)
    src_ext = extract_ext(sanitized_name)
    stem = sanitize_filename(extract_stem(sanitized_name))
    target_format_clean = normalize_ext(target_format)

    if not src_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File has no detectable extension.",
        )

    if settings.LITE_MODE:
        if not is_lite_conversion_supported(src_ext, target_format_clean):
            allowed = get_lite_available_targets(src_ext)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Conversion from '.{src_ext}' to '.{target_format_clean}' is not available in Vercel Lite. "
                    f"Use Docker full mode for office documents, presentations, ebooks, CAD, and 7z/RAR."
                    + (f" Lite targets for '.{src_ext}': {', '.join(allowed)}" if allowed else "")
                ),
            )
    else:
        if not is_conversion_supported(src_ext, target_format_clean):
            allowed = get_available_targets(src_ext)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Conversion from '.{src_ext}' to '.{target_format_clean}' is not supported. "
                    f"Allowed target formats: {', '.join(allowed) if allowed else 'None'}"
                ),
            )

    parsed_options = {}
    if options:
        try:
            parsed_options = json.loads(options)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed options JSON string.",
            )

    max_mb = settings.LITE_MAX_UPLOAD_MB if settings.LITE_MODE else settings.MAX_FILE_SIZE_MB
    max_bytes = max_mb * 1024 * 1024
    chunk_size = 512 * 1024  # 512 KB chunks

    tmpdir = tempfile.mkdtemp(prefix="forma_convert_")
    tmp_path = Path(tmpdir)
    input_path = tmp_path / f"input_{sanitized_name}"
    output_filename = sanitize_filename(f"{stem}.{target_format_clean}")
    output_path = tmp_path / f"result_{output_filename}"

    try:
        total_written = 0
        with open(input_path, "wb") as f:
            while chunk := await file.read(chunk_size):
                total_written += len(chunk)
                if total_written > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=(
                            f"File melebihi batas maksimal {max_mb} MB / "
                            f"File exceeds maximum upload limit of {max_mb} MB."
                        ),
                    )
                f.write(chunk)

        result_path = _run_conversion_sync(
            input_path=input_path,
            output_path=output_path,
            src_ext=src_ext,
            target_format=target_format_clean,
            options=parsed_options,
            lite_mode=settings.LITE_MODE,
        )

        if not result_path.exists():
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Conversion finished but output file was not produced.",
            )

        mime_type, _ = mimetypes.guess_type(output_filename)
        return FileResponse(
            path=str(result_path),
            filename=output_filename,
            media_type=mime_type or "application/octet-stream",
            headers={"Cache-Control": "no-store"},
            background=BackgroundTask(shutil.rmtree, tmpdir, True),
        )
    except HTTPException:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise
    except ValueError as e:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Conversion failed: {str(e)}",
        )


if not settings.LITE_MODE:
    from app.core.storage import job_state_manager, storage_manager
    from app.workers.tasks import convert_file_task, dispatch_async_job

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
        src_ext = extract_ext(sanitized_name)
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
