import logging
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger(__name__)


class FontEngine:
    """
    Handles typography font conversions (TTF, OTF, WOFF, WOFF2, EOT)
    using fontTools, woff2 CLI, or FontForge.
    """

    def __init__(self):
        self.woff2_compress = shutil.which("woff2_compress")
        self.woff2_decompress = shutil.which("woff2_decompress")
        self.fontforge_path = shutil.which("fontforge")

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
            progress_callback(20, f"Loading font tables for {src_ext.upper()}...")

        # 1. Try Python fontTools if installed
        try:
            # pyrefly: ignore[missing-import]
            from fontTools.ttLib import TTFont

            font = TTFont(str(input_file))
            if target_ext == "woff2":
                font.flavor = "woff2"
            elif target_ext == "woff":
                font.flavor = "woff"
            else:
                font.flavor = None

            if progress_callback:
                progress_callback(70, f"Compiling font tables to {target_ext.upper()}...")

            font.save(str(output_file))
            if progress_callback:
                progress_callback(100, f"Font converted to {target_ext.upper()}.")
            return output_file
        except ImportError:
            pass
        except Exception as e:
            logger.warning(f"fontTools conversion failed, attempting CLI fallback: {e}")

        # 2. Try woff2 CLI tools
        if target_ext == "woff2" and self.woff2_compress:
            cmd = [self.woff2_compress, str(input_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            generated = input_file.with_suffix(".woff2")
            if generated.exists():
                generated.rename(output_file)
                if progress_callback:
                    progress_callback(100, "Font compressed to WOFF2.")
                return output_file

        if src_ext == "woff2" and target_ext in ("ttf", "otf") and self.woff2_decompress:
            cmd = [self.woff2_decompress, str(input_file)]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            generated = input_file.with_suffix(f".{target_ext}")
            if generated.exists():
                generated.rename(output_file)
                if progress_callback:
                    progress_callback(100, f"Font decompressed to {target_ext.upper()}.")
                return output_file

        # 3. Try FontForge CLI script
        if self.fontforge_path:
            script = f'Open("{input_file.as_posix()}"); Generate("{output_file.as_posix()}");'
            cmd = [self.fontforge_path, "-lang=ff", "-c", script]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
            if res.returncode == 0 and output_file.exists():
                if progress_callback:
                    progress_callback(100, f"FontForge conversion complete.")
                return output_file

        raise RuntimeError(
            f"No suitable engine available to convert font from '{src_ext}' to '{target_ext}'. "
            "Install fonttools (`pip install fonttools`) or FontForge."
        )


font_engine = FontEngine()
