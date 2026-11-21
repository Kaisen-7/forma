import logging
from pathlib import Path
from typing import Any, Callable, Dict, Optional
from PIL import Image

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

logger = logging.getLogger(__name__)


class ImageEngine:
    """
    Handles raster and modern image conversions using Pillow / pillow-heif.
    """

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        """
        Convert input image to target format with alpha layer handling.
        """
        opts = options or {}
        quality = int(opts.get("quality", 90))
        target_ext = target_format.lower().lstrip(".")

        if progress_callback:
            progress_callback(20, f"Decoding {input_file.suffix.upper()} image buffer...")

        with Image.open(input_file) as img:
            # Handle alpha channel when target format does not support transparency
            if target_ext in ("jpg", "jpeg") and img.mode in ("RGBA", "LA", "P"):
                if progress_callback:
                    progress_callback(50, "Compositing alpha channel against neutral background...")
                # Create white background image
                background = Image.new("RGB", img.size, (255, 255, 255))
                if img.mode == "P":
                    img = img.convert("RGBA")
                background.paste(img, mask=img.split()[-1])  # Use alpha as mask
                img_to_save = background
            elif target_ext == "pdf":
                if img.mode != "RGB":
                    img_to_save = img.convert("RGB")
                else:
                    img_to_save = img
            elif target_ext == "ico":
                # Resize for icon dimensions if large
                img_to_save = img.copy()
                img_to_save.thumbnail((256, 256), Image.Resampling.LANCZOS)
            else:
                img_to_save = img

            if progress_callback:
                progress_callback(75, f"Encoding into {target_ext.upper()} format...")

            save_kwargs: Dict[str, Any] = {}
            if target_ext in ("jpg", "jpeg"):
                save_kwargs["quality"] = quality
                save_kwargs["optimize"] = True
                format_name = "JPEG"
            elif target_ext == "webp":
                save_kwargs["quality"] = quality
                format_name = "WEBP"
            elif target_ext == "png":
                save_kwargs["optimize"] = True
                format_name = "PNG"
            elif target_ext == "pdf":
                format_name = "PDF"
            elif target_ext == "ico":
                format_name = "ICO"
            elif target_ext == "bmp":
                format_name = "BMP"
            elif target_ext in ("tiff", "tif"):
                format_name = "TIFF"
            else:
                format_name = target_ext.upper()

            img_to_save.save(output_file, format=format_name, **save_kwargs)

        if progress_callback:
            progress_callback(100, f"Image converted successfully to {target_ext.upper()}.")

        return output_file


image_engine = ImageEngine()
