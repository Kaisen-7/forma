import logging
import os
import shutil
import subprocess
import tarfile
import zipfile
from pathlib import Path
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)

# Maximum allowed uncompressed extraction size to prevent zip-bombs (1 GB)
MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024


class ArchiveEngine:
    """
    Handles Archive repacking and conversion (ZIP, 7Z, TAR.GZ) with zip-bomb safeguards.
    """

    def __init__(self):
        self.p7zip_path = shutil.which("7z") or shutil.which("7za")

    def _extract(self, input_file: Path, extract_dir: Path, progress_callback: Optional[Callable[[int, str], None]] = None) -> None:
        src_ext = input_file.suffix.lower()

        if progress_callback:
            progress_callback(25, f"Unpacking {src_ext.upper()} archive...")

        extracted_size = 0

        if src_ext == ".zip":
            with zipfile.ZipFile(input_file, "r") as zf:
                for member in zf.infolist():
                    extracted_size += member.file_size
                    if extracted_size > MAX_UNCOMPRESSED_BYTES:
                        raise ValueError("Decompressed archive exceeds safety limit (1 GB max). Possible zip-bomb.")
                    # Prevent directory traversal inside ZIP
                    target_path = extract_dir / member.filename
                    if not target_path.resolve().is_relative_to(extract_dir.resolve()):
                        continue
                    zf.extract(member, extract_dir)
            return

        if src_ext in (".tar", ".gz") or input_file.name.endswith(".tar.gz"):
            with tarfile.open(input_file, "r:*") as tf:
                for member in tf.getmembers():
                    extracted_size += member.size
                    if extracted_size > MAX_UNCOMPRESSED_BYTES:
                        raise ValueError("Decompressed archive exceeds safety limit (1 GB max).")
                    target_path = extract_dir / member.name
                    if not target_path.resolve().is_relative_to(extract_dir.resolve()):
                        continue
                    tf.extract(member, extract_dir)
            return

        # 7z or RAR extraction via 7z CLI
        if self.p7zip_path:
            cmd = [self.p7zip_path, "x", f"-o{str(extract_dir)}", "-y", str(input_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
            if res.returncode != 0:
                raise RuntimeError(f"7z extraction failed: {res.stderr.decode('utf-8', errors='ignore')}")
            return

        raise RuntimeError(f"No suitable decompression engine found for {src_ext}.")

    def _pack(self, extract_dir: Path, output_file: Path, target_ext: str, progress_callback: Optional[Callable[[int, str], None]] = None) -> None:
        if progress_callback:
            progress_callback(70, f"Compressing contents into {target_ext.upper()} archive...")

        all_files = [f for f in extract_dir.rglob("*") if f.is_file()]

        if target_ext == "zip":
            with zipfile.ZipFile(output_file, "w", zipfile.ZIP_DEFLATED) as zf:
                for f in all_files:
                    arcname = f.relative_to(extract_dir)
                    zf.write(f, arcname=str(arcname))
            return

        if target_ext in ("tar.gz", "tar"):
            mode = "w:gz" if "gz" in target_ext else "w"
            with tarfile.open(output_file, mode) as tf:
                for f in all_files:
                    arcname = f.relative_to(extract_dir)
                    tf.add(f, arcname=str(arcname))
            return

        if target_ext == "7z" and self.p7zip_path:
            cmd = [self.p7zip_path, "a", "-t7z", "-mx=7", str(output_file), f"{str(extract_dir)}/*"]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
            if res.returncode != 0:
                raise RuntimeError(f"7z compression failed: {res.stderr.decode('utf-8', errors='ignore')}")
            return

        # Fallback to standard ZIP if requested 7z without CLI
        with zipfile.ZipFile(output_file, "w", zipfile.ZIP_DEFLATED) as zf:
            for f in all_files:
                arcname = f.relative_to(extract_dir)
                zf.write(f, arcname=str(arcname))

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        """
        Repack archive into target archive format.
        """
        target_ext = target_format.lower().lstrip(".")
        extract_dir = output_file.parent / "extracted"
        extract_dir.mkdir(parents=True, exist_ok=True)

        try:
            self._extract(input_file, extract_dir, progress_callback)
            self._pack(extract_dir, output_file, target_ext, progress_callback)
        finally:
            shutil.rmtree(extract_dir, ignore_errors=True)

        if progress_callback:
            progress_callback(100, f"Archive re-packaged as {target_ext.upper()}.")

        return output_file


archive_engine = ArchiveEngine()
