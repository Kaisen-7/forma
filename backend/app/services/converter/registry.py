import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

logger = logging.getLogger(__name__)

# Fallback definition for fast initialization
CATEGORIES_CATALOG: Dict[str, Dict[str, Any]] = {}
FORMAT_INDEX: Dict[str, Dict[str, Any]] = {}

# Target format compatibility matrix by category
COMPATIBILITY_MAP: Dict[str, List[str]] = {
    "image": ["webp", "png", "jpg", "avif", "ico", "pdf", "bmp", "tiff", "gif"],
    "document": ["pdf", "docx", "odt", "rtf", "html", "md", "txt"],
    "spreadsheet_data": ["xlsx", "csv", "pdf", "ods", "tsv", "json", "yaml", "toml"],
    "presentation": ["pdf", "pptx", "odp", "html"],
    "audio": ["mp3", "wav", "flac", "aac", "ogg", "m4a", "opus", "aiff"],
    "video": ["mp4", "webm", "mkv", "mov", "avi", "gif", "mp3", "wav", "flac", "aac"],
    "archive": ["zip", "7z", "tar.gz", "tar"],
    "ebook": ["epub", "mobi", "pdf", "azw3", "txt"],
    "font": ["woff2", "woff", "ttf", "otf", "eot"],
    "3d_cad": ["obj", "stl", "gltf", "glb", "dae"],
}

# Subcategory targets for spreadsheet vs pure data
SPREADSHEET_EXTS: Set[str] = {"xlsx", "xls", "ods", "csv", "tsv", "numbers"}
DATA_CONFIG_EXTS: Set[str] = {"json", "yaml", "yml", "sql", "toml", "xml"}


def _load_catalog():
    global CATEGORIES_CATALOG, FORMAT_INDEX
    json_path = Path(__file__).resolve().parent.parent.parent / "core" / "file_types.json"
    if json_path.exists():
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                for cat in data.get("categories", []):
                    cat_id = cat["id"]
                    CATEGORIES_CATALOG[cat_id] = {
                        "label": cat["label"],
                        "recommended_engine": cat.get("recommended_engine", []),
                        "formats": cat.get("formats", []),
                    }
                    for fmt in cat.get("formats", []):
                        primary_ext = fmt["ext"].lower()
                        item_info = {
                            "category": cat_id,
                            "name": fmt["name"],
                            "subcategory": fmt.get("subcategory"),
                            "mime": fmt["mime"],
                            "mime_types": fmt.get("mime_types", []),
                            "recommended_engine": cat.get("recommended_engine", []),
                        }
                        FORMAT_INDEX[primary_ext] = item_info
                        for alias in fmt.get("extensions", []):
                            clean_alias = alias.lstrip(".").lower()
                            FORMAT_INDEX[clean_alias] = item_info
        except Exception as e:
            logger.warning(f"Could not load file_types.json: {e}")


_load_catalog()


def normalize_ext(ext: str) -> str:
    """Strip leading dots and normalize extension."""
    norm = ext.lower().lstrip(".")
    if norm in ("jpeg", "pjpeg"):
        return "jpg"
    if norm in ("yml", "yaml"):
        return "yaml"
    if norm == "htm":
        return "html"
    if norm == "tgz":
        return "tar.gz"
    if norm == "tif":
        return "tiff"
    if norm == "heif":
        return "heic"
    if norm == "aif":
        return "aiff"
    return norm


def extract_ext(filename: str) -> str:
    """Extract normalized extension from a filename, handling compound extensions like .tar.gz."""
    lower = filename.lower()
    if lower.endswith(".tar.gz"):
        return "tar.gz"
    if lower.endswith(".tgz"):
        return "tar.gz"
    return normalize_ext(Path(filename).suffix.lstrip("."))


def extract_stem(filename: str) -> str:
    """Extract filename stem, handling compound extensions like .tar.gz."""
    lower = filename.lower()
    if lower.endswith(".tar.gz"):
        return filename[:-7] or "output"
    return Path(filename).stem or "output"


# Lite mode matrix (Vercel serverless)
LITE_INPUT_FORMATS: Dict[str, Set[str]] = {
    "image": {"png", "jpg", "webp", "bmp", "tiff", "ico", "gif", "heic"},
    "data": {"json", "yaml", "toml", "csv", "tsv", "txt", "md"},
    "archive": {"zip", "tar", "tar.gz"},
    "font": {"ttf", "otf", "woff", "woff2"},
    "audio": {"mp3", "wav", "flac", "ogg", "m4a", "aac"},
    "video": {"mp4", "mov", "webm", "mkv"},
}

LITE_COMPATIBILITY_MAP: Dict[str, List[str]] = {
    "image": ["png", "jpg", "webp", "bmp", "tiff", "ico", "gif", "pdf"],
    "data": ["json", "yaml", "toml", "csv", "tsv", "txt", "md", "html"],
    "archive": ["zip", "tar", "tar.gz"],
    "font": ["ttf", "otf", "woff", "woff2"],
    "audio": ["mp3", "wav", "flac", "ogg", "m4a", "aac"],
    "video": ["mp4", "webm", "gif", "mp3", "wav", "flac", "ogg", "m4a", "aac"],
}


def get_lite_category(ext: str) -> Optional[str]:
    """Retrieve Vercel Lite category for a normalized extension, or None if unsupported."""
    norm = normalize_ext(ext)
    for cat, exts in LITE_INPUT_FORMATS.items():
        if norm in exts:
            return cat
    return None


def get_lite_available_targets(source_ext: str) -> List[str]:
    """Return valid target formats supported in Vercel Lite mode."""
    norm_src = normalize_ext(source_ext)
    cat = get_lite_category(norm_src)
    if not cat:
        return []
    targets = LITE_COMPATIBILITY_MAP.get(cat, [])
    return [t for t in targets if normalize_ext(t) != norm_src]


def is_lite_conversion_supported(source_ext: str, target_ext: str) -> bool:
    """Check if a conversion path is supported in Vercel Lite mode."""
    norm_target = normalize_ext(target_ext)
    return norm_target in [normalize_ext(t) for t in get_lite_available_targets(source_ext)]


def get_category_for_ext(ext: str) -> Optional[str]:
    """Retrieve category id for an extension from the loaded catalog."""
    norm = normalize_ext(ext)
    info = FORMAT_INDEX.get(norm)
    if info:
        return info["category"]

    # Hardcoded fallback mappings
    if norm in ("mp4", "mov", "mkv", "webm", "avi", "gif", "wmv", "flv", "m4v", "3gp", "mpeg", "ts", "vob", "ogv"):
        return "video"
    if norm in ("mp3", "wav", "flac", "ogg", "aac", "m4a", "opus", "amr", "alac", "aiff", "pcm", "wma"):
        return "audio"
    if norm in ("jpg", "png", "webp", "avif", "heic", "bmp", "tiff", "ico", "svg", "eps", "ai", "psd", "raw", "cr2", "nef", "arw", "dng"):
        return "image"
    if norm in ("pdf", "docx", "doc", "odt", "rtf", "txt", "md", "html", "xml", "tex"):
        return "document"
    if norm in ("xlsx", "xls", "ods", "csv", "tsv", "numbers", "json", "yaml", "sql", "toml"):
        return "spreadsheet_data"
    if norm in ("pptx", "ppt", "odp", "key", "ppsx"):
        return "presentation"
    if norm in ("zip", "rar", "7z", "tar", "gz", "tar.gz", "bz2", "xz", "iso"):
        return "archive"
    if norm in ("epub", "mobi", "azw3", "fb2", "lit", "cbr", "cbz"):
        return "ebook"
    if norm in ("ttf", "otf", "woff", "woff2", "eot"):
        return "font"
    if norm in ("obj", "fbx", "stl", "glb", "gltf", "dae", "dwg", "dxf"):
        return "3d_cad"

    return None


def get_available_targets(source_ext: str) -> List[str]:
    """
    Returns valid destination formats for the given source file extension.
    Excludes the exact source format itself from the list.
    """
    norm_src = normalize_ext(source_ext)
    category = get_category_for_ext(norm_src)
    if not category:
        return []

    # Fine-tuned targets for spreadsheet_data
    if category == "spreadsheet_data":
        if norm_src in SPREADSHEET_EXTS:
            targets = ["xlsx", "csv", "pdf", "ods", "tsv", "json"]
        else:
            targets = ["json", "yaml", "toml", "csv", "txt"]
        return [t for t in targets if normalize_ext(t) != norm_src]

    targets = COMPATIBILITY_MAP.get(category, [])
    return [t for t in targets if normalize_ext(t) != norm_src]


def is_conversion_supported(source_ext: str, target_ext: str) -> bool:
    """
    Check if a conversion path from source_ext to target_ext is supported.
    """
    valid_targets = get_available_targets(source_ext)
    return normalize_ext(target_ext) in [normalize_ext(t) for t in valid_targets]


def get_format_metadata(ext: str) -> Optional[Dict[str, Any]]:
    """Retrieve full metadata for an extension."""
    norm = normalize_ext(ext)
    return FORMAT_INDEX.get(norm)
