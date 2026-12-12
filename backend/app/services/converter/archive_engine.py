import logging
import os
import shutil
import subprocess
import tarfile
import zipfile
from pathlib import Path, PurePosixPath
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)

# Maximum allowed uncompressed extraction size to prevent zip-bombs (1 GB full / 50 MB lite)
MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024
LITE_MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
LITE_MAX_FILES = 1000


def _validate_archive_entry_path(entry_name: str, extract_dir: Path) -> Path:
    """
    Validate an archive entry name against path traversal and absolute paths.
    Returns the resolved target path inside extract_dir.
    """
    if not entry_name or "\x00" in entry_name:
        raise ValueError("Archive contains an invalid empty or null-byte entry path.")

    normalized = entry_name.replace("\\", "/")
    if normalized.startswith("/") or (len(normalized) >= 2 and normalized[1] == ":"):
        raise ValueError(f"Archive entry uses a forbidden absolute path: '{entry_name}'.")

    pure = PurePosixPath(normalized)
    if ".." in pure.parts:
        raise ValueError(f"Archive entry contains forbidden path traversal ('..'): '{entry_name}'.")

    rel_parts = [p for p in pure.parts if p not in ("", ".")]
    if not rel_parts:
        raise ValueError(f"Archive entry resolves to an empty path: '{entry_name}'.")

    target_path = extract_dir.joinpath(*rel_parts)
    if not target_path.resolve().is_relative_to(extract_dir.resolve()):
        raise ValueError(f"Archive entry escapes extraction root: '{entry_name}'.")

    return target_path


class ArchiveEngine:
    """
    Handles Archive repacking and conversion (ZIP, 7Z, TAR, TAR.GZ) with zip-bomb and traversal safeguards.
    """

    def __init__(self):
        self.p7zip_path = shutil.which("7z") or shutil.which("7za")

    def _extract(
        self,
        input_file: Path,
        extract_dir: Path,
        progress_callback: Optional[Callable[[int, str], None]] = None,
        max_uncompressed_bytes: int = MAX_UNCOMPRESSED_BYTES,
        max_files: Optional[int] = None,
        allow_7z: bool = True,
    ) -> None:
        name_lower = input_file.name.lower()
        src_ext = ".tar.gz" if name_lower.endswith((".tar.gz", ".tgz")) else input_file.suffix.lower()

        if progress_callback:
            progress_callback(25, f"Unpacking {src_ext.upper()} archive...")

        extracted_size = 0
        file_count = 0
        chunk_size = 64 * 1024

        if src_ext == ".zip":
            with zipfile.ZipFile(input_file, "r") as zf:
                for member in zf.infolist():
                    if member.is_dir():
                        # Still validate directory names against traversal
                        if member.filename not in ("", ".", "./"):
                            _validate_archive_entry_path(member.filename, extract_dir)
                        continue

                    file_count += 1
                    if max_files is not None and file_count > max_files:
                        raise ValueError(f"Archive exceeds maximum allowed file count ({max_files} files max).")

                    # Reject symlinks stored in ZIP external_attr (POSIX S_IFLNK = 0o120000)
                    unix_mode = (member.external_attr >> 16) & 0o170000
                    if unix_mode == 0o120000:
                        raise ValueError(f"Symbolic links in archive are not permitted: '{member.filename}'.")

                    target_path = _validate_archive_entry_path(member.filename, extract_dir)
                    if member.file_size > max_uncompressed_bytes:
                        raise ValueError("Decompressed archive exceeds safety size limit.")

                    target_path.parent.mkdir(parents=True, exist_ok=True)
                    with zf.open(member, "r") as src_f, open(target_path, "wb") as dst_f:
                        while True:
                            chunk = src_f.read(chunk_size)
                            if not chunk:
                                break
                            extracted_size += len(chunk)
                            if extracted_size > max_uncompressed_bytes:
                                raise ValueError("Decompressed archive exceeds safety size limit.")
                            dst_f.write(chunk)
            return

        if src_ext in (".tar", ".tar.gz", ".gz"):
            with tarfile.open(input_file, "r:*") as tf:
                for member in tf.getmembers():
                    if member.issym() or member.islnk():
                        raise ValueError(f"Symbolic or hard links in archive are not permitted: '{member.name}'.")

                    if member.isdir():
                        if member.name not in ("", ".", "./"):
                            _validate_archive_entry_path(member.name, extract_dir)
                        continue

                    if not member.isreg():
                        continue

                    file_count += 1
                    if max_files is not None and file_count > max_files:
                        raise ValueError(f"Archive exceeds maximum allowed file count ({max_files} files max).")

                    target_path = _validate_archive_entry_path(member.name, extract_dir)
                    if member.size > max_uncompressed_bytes:
                        raise ValueError("Decompressed archive exceeds safety size limit.")

                    src_f = tf.extractfile(member)
                    if src_f is None:
                        continue

                    target_path.parent.mkdir(parents=True, exist_ok=True)
                    with src_f, open(target_path, "wb") as dst_f:
                        while True:
                            chunk = src_f.read(chunk_size)
                            if not chunk:
                                break
                            extracted_size += len(chunk)
                            if extracted_size > max_uncompressed_bytes:
                                raise ValueError("Decompressed archive exceeds safety size limit.")
                            dst_f.write(chunk)
            return

        # 7z or RAR extraction via 7z CLI
        if allow_7z and self.p7zip_path:
            cmd = [self.p7zip_path, "x", f"-o{str(extract_dir)}", "-y", str(input_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
            if res.returncode != 0:
                raise RuntimeError(f"7z extraction failed: {res.stderr.decode('utf-8', errors='ignore')}")
            return

        raise ValueError(f"Archive format '{src_ext}' is not supported without 7-Zip.")

    def _pack(
        self,
        extract_dir: Path,
        output_file: Path,
        target_ext: str,
        progress_callback: Optional[Callable[[int, str], None]] = None,
        allow_7z: bool = True,
    ) -> None:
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

        if target_ext == "7z":
            if allow_7z and self.p7zip_path:
                cmd = [self.p7zip_path, "a", "-t7z", "-mx=7", str(output_file), f"{str(extract_dir)}/*"]
                res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
                if res.returncode != 0:
                    raise RuntimeError(f"7z compression failed: {res.stderr.decode('utf-8', errors='ignore')}")
                return
            if not allow_7z:
                raise ValueError("7z archive creation is not available in Vercel Lite. Use Docker full mode.")

        # Fallback to standard ZIP if requested 7z without CLI in full mode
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
        opts = options or {}
        max_uncompressed_bytes = int(opts.get("max_uncompressed_bytes", MAX_UNCOMPRESSED_BYTES))
        max_files = opts.get("max_files")
        if max_files is not None:
            max_files = int(max_files)
        allow_7z = bool(opts.get("allow_7z", True))

        target_ext = target_format.lower().lstrip(".")
        extract_dir = output_file.parent / "extracted"
        extract_dir.mkdir(parents=True, exist_ok=True)

        try:
            self._extract(
                input_file,
                extract_dir,
                progress_callback=progress_callback,
                max_uncompressed_bytes=max_uncompressed_bytes,
                max_files=max_files,
                allow_7z=allow_7z,
            )
            self._pack(
                extract_dir,
                output_file,
                target_ext,
                progress_callback=progress_callback,
                allow_7z=allow_7z,
            )
        finally:
            shutil.rmtree(extract_dir, ignore_errors=True)

        if progress_callback:
            progress_callback(100, f"Archive re-packaged as {target_ext.upper()}.")

        return output_file


archive_engine = ArchiveEngine()
