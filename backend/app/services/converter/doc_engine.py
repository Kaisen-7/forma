import logging
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)


class DocEngine:
    """
    Handles Office and text document conversion via LibreOffice headless and Pandoc.
    """

    def __init__(self):
        self.libreoffice_path = (
            shutil.which("libreoffice")
            or shutil.which("soffice")
            or self._find_windows_libreoffice()
        )
        self.pandoc_path = shutil.which("pandoc")

    def _find_windows_libreoffice(self) -> Optional[str]:
        candidates = [
            r"C:\Program Files\LibreOffice\program\soffice.exe",
            r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
        ]
        for c in candidates:
            if os.path.exists(c):
                return c
        return None

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        job_id: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        """
        Convert office documents (DOCX, PPTX, XLSX, ODT, TXT, MD) to PDF or other formats.
        """
        target_ext = target_format.lower().lstrip(".")
        src_ext = input_file.suffix.lower().lstrip(".")

        if progress_callback:
            progress_callback(15, f"Preparing document conversion engine for {target_ext.upper()}...")

        # If converting plain markdown/html/text, check if pandoc is suitable
        if src_ext in ("md", "html", "txt") and target_ext in ("html", "md", "txt") and self.pandoc_path:
            if progress_callback:
                progress_callback(50, "Executing Pandoc text pipeline...")
            cmd = [self.pandoc_path, str(input_file), "-o", str(output_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, "Document conversion complete.")
                return output_file

        # LibreOffice conversion
        if not self.libreoffice_path:
            raise RuntimeError(
                "LibreOffice is not installed. Please run inside the Docker container "
                "or install LibreOffice for document conversion."
            )

        # Isolated user installation profile to avoid concurrency lock errors
        profile_dir = output_file.parent / f"lo_profile_{job_id}"
        profile_dir.mkdir(parents=True, exist_ok=True)
        profile_uri = profile_dir.as_uri()

        out_dir = output_file.parent

        cmd = [
            self.libreoffice_path,
            "--headless",
            f"-env:UserInstallation={profile_uri}",
            "--convert-to", target_ext,
            "--outdir", str(out_dir),
            str(input_file),
        ]

        if progress_callback:
            progress_callback(45, f"Rendering document via LibreOffice to {target_ext.upper()}...")

        logger.info(f"Invoking LibreOffice: {' '.join(cmd)}")
        res = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=180,
        )

        # Clean up user profile
        shutil.rmtree(profile_dir, ignore_errors=True)

        if res.returncode != 0:
            raise RuntimeError(f"LibreOffice conversion failed: {res.stderr}")

        # Locate produced file
        expected_output = out_dir / f"{input_file.stem}.{target_ext}"
        if expected_output.exists():
            if expected_output != output_file:
                if output_file.exists():
                    output_file.unlink()
                expected_output.rename(output_file)
            if progress_callback:
                progress_callback(100, "Document converted successfully.")
            return output_file

        raise FileNotFoundError(f"Expected converted document '{expected_output.name}' was not created.")


doc_engine = DocEngine()
