import logging
import os
import shutil
import subprocess
import zipfile
from pathlib import Path
from typing import Callable, Optional

logger = logging.getLogger(__name__)


class GalleryService:
    """
    Downloads photos, image carousels, and albums from social platforms.
    Packages multiple images into a .zip archive automatically.
    """

    def download_gallery(
        self,
        url: str,
        output_dir: Path,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        """
        Download photos/album using gallery-dl, fallback to yt-dlp, and zip if multi-item.
        """
        if progress_callback:
            progress_callback(10, "Initializing photo extractor...")

        # Sub-folder to isolate raw downloads
        raw_dir = output_dir / "raw"
        raw_dir.mkdir(parents=True, exist_ok=True)

        gallery_dl_path = shutil.which("gallery-dl")
        success = False

        if gallery_dl_path:
            if progress_callback:
                progress_callback(30, "Fetching gallery items via gallery-dl...")
            cmd = [
                gallery_dl_path,
                "--destination",
                str(raw_dir),
                "--no-mtime",
                url,
            ]
            try:
                res = subprocess.run(
                    cmd,
                    shell=False,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=180,
                )
                if res.returncode == 0:
                    success = True
            except Exception as e:
                logger.warning(f"gallery-dl invocation failed: {e}")

        if not success:
            # Fallback to yt-dlp image/generic extraction
            if progress_callback:
                progress_callback(40, "Extracting media using fallback engine...")
            from app.services.downloader.ytdlp_service import ytdlp_service
            try:
                downloaded = ytdlp_service.download_media(
                    url=url,
                    output_dir=raw_dir,
                    mode="video_mp4",
                    progress_callback=progress_callback,
                )
                if downloaded and downloaded.exists():
                    success = True
            except Exception as e:
                logger.error(f"Fallback downloader also failed: {e}")

        # Scan raw_dir for downloaded files
        downloaded_files = [f for f in raw_dir.rglob("*") if f.is_file()]

        if not downloaded_files:
            raise RuntimeError("No photo or media assets could be extracted from this URL.")

        if progress_callback:
            progress_callback(85, f"Discovered {len(downloaded_files)} asset(s)...")

        # If exactly one file, move it to output_dir
        if len(downloaded_files) == 1:
            single_file = downloaded_files[0]
            target = output_dir / f"result_{single_file.name}"
            shutil.move(str(single_file), str(target))
            shutil.rmtree(raw_dir, ignore_errors=True)
            if progress_callback:
                progress_callback(100, "Download completed.")
            return target

        # If multiple files, bundle into a ZIP archive
        if progress_callback:
            progress_callback(90, f"Packaging {len(downloaded_files)} assets into ZIP...")

        zip_target = output_dir / "result_gallery_album.zip"
        with zipfile.ZipFile(zip_target, "w", zipfile.ZIP_DEFLATED) as zf:
            for idx, file_path in enumerate(downloaded_files):
                # Clean archive internal filename
                arcname = f"photo_{idx + 1:03d}{file_path.suffix}"
                zf.write(file_path, arcname=arcname)

        shutil.rmtree(raw_dir, ignore_errors=True)

        if progress_callback:
            progress_callback(100, "ZIP packaging completed.")

        return zip_target


gallery_service = GalleryService()
