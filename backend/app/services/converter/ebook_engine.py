import logging
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)


class EbookEngine:
    """
    Handles E-Book format conversions (EPUB, MOBI, AZW3, FB2, PDF, TXT)
    using Calibre's ebook-convert CLI or Pandoc.
    """

    def __init__(self):
        self.ebook_convert_path = shutil.which("ebook-convert")
        self.pandoc_path = shutil.which("pandoc")

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        target_ext = target_format.lower().lstrip(".")
        src_ext = input_file.suffix.lower().lstrip(".")

        if progress_callback:
            progress_callback(15, f"Preparing E-Book conversion to {target_ext.upper()}...")

        # 1. Try Calibre ebook-convert
        if self.ebook_convert_path:
            if progress_callback:
                progress_callback(40, f"Invoking Calibre engine ({src_ext.upper()} -> {target_ext.upper()})...")
            cmd = [self.ebook_convert_path, str(input_file), str(output_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=300)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, f"E-Book converted successfully to {target_ext.upper()}.")
                return output_file

        # 2. Try Pandoc for EPUB/PDF/TXT/HTML
        if self.pandoc_path and src_ext in ("epub", "md", "txt", "html") and target_ext in ("epub", "pdf", "html", "txt"):
            if progress_callback:
                progress_callback(50, "Invoking Pandoc document pipeline...")
            cmd = [self.pandoc_path, str(input_file), "-o", str(output_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, f"E-Book converted via Pandoc.")
                return output_file

        raise RuntimeError(
            f"E-Book conversion from '{src_ext}' to '{target_ext}' requires Calibre "
            "(`ebook-convert`) or Pandoc installed in the environment."
        )


ebook_engine = EbookEngine()
