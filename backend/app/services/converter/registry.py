from typing import Dict, List, Optional, Set

# Extension classification sets
VIDEO_EXTS: Set[str] = {"mp4", "mov", "mkv", "webm", "avi", "gif"}
AUDIO_EXTS: Set[str] = {"mp3", "wav", "flac", "ogg", "aac", "m4a"}
IMAGE_EXTS: Set[str] = {"jpg", "jpeg", "png", "webp", "avif", "heic", "bmp", "tiff", "ico"}
DOC_EXTS: Set[str] = {"docx", "xlsx", "pptx", "odt", "rtf", "txt", "md", "html", "pdf"}
ARCHIVE_EXTS: Set[str] = {"zip", "rar", "7z", "tar", "gz", "tar.gz"}

# Target format compatibility matrix
COMPATIBILITY_MAP: Dict[str, List[str]] = {
    # Video can convert to video or extract audio
    "video": ["mp4", "webm", "mkv", "gif", "mp3", "wav"],
    # Audio can convert to audio formats
    "audio": ["mp3", "wav", "flac", "ogg", "m4a"],
    # Image can convert to image formats or PDF
    "image": ["webp", "png", "jpg", "avif", "ico", "pdf"],
    # Document can convert to PDF or text-based documents
    "doc": ["pdf", "docx", "html", "md", "txt"],
    # Archive can convert between archive formats
    "archive": ["zip", "7z", "tar.gz"],
}


def normalize_ext(ext: str) -> str:
    """Strip leading dots and normalize extension."""
    norm = ext.lower().lstrip(".")
    if norm == "jpeg":
        return "jpg"
    return norm


def get_category_for_ext(ext: str) -> Optional[str]:
    norm = normalize_ext(ext)
    if norm in VIDEO_EXTS:
        return "video"
    if norm in AUDIO_EXTS:
        return "audio"
    if norm in IMAGE_EXTS:
        return "image"
    if norm in DOC_EXTS:
        return "doc"
    if norm in ARCHIVE_EXTS:
        return "archive"
    return None


def get_available_targets(source_ext: str) -> List[str]:
    """
    Returns valid destination formats for the given source file extension.
    Excludes the exact source format itself from the list.
    """
    category = get_category_for_ext(source_ext)
    if not category:
        return []

    norm_src = normalize_ext(source_ext)
    targets = COMPATIBILITY_MAP.get(category, [])
    return [t for t in targets if t != norm_src]


def is_conversion_supported(source_ext: str, target_ext: str) -> bool:
    """
    Check if a conversion path from source_ext to target_ext is supported.
    """
    valid_targets = get_available_targets(source_ext)
    return normalize_ext(target_ext) in [normalize_ext(t) for t in valid_targets]
