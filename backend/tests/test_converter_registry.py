from app.services.converter.registry import (
    get_available_targets,
    get_category_for_ext,
    is_conversion_supported,
    normalize_ext,
)


def test_normalize_ext():
    assert normalize_ext(".MP4") == "mp4"
    assert normalize_ext("JPEG") == "jpg"
    assert normalize_ext("tar.gz") == "tar.gz"


def test_category_mapping():
    assert get_category_for_ext("mp4") == "video"
    assert get_category_for_ext("mp3") == "audio"
    assert get_category_for_ext("png") == "image"
    assert get_category_for_ext("docx") == "doc"
    assert get_category_for_ext("zip") == "archive"
    assert get_category_for_ext("unknown_ext") is None


def test_available_targets():
    png_targets = get_available_targets("png")
    assert "webp" in png_targets
    assert "jpg" in png_targets
    assert "pdf" in png_targets
    assert "png" not in png_targets  # Should exclude identical target

    docx_targets = get_available_targets("docx")
    assert "pdf" in docx_targets


def test_conversion_support():
    assert is_conversion_supported("mov", "mp4") is True
    assert is_conversion_supported("png", "webp") is True
    assert is_conversion_supported("docx", "pdf") is True
    assert is_conversion_supported("zip", "7z") is True

    # Incompatible crossing
    assert is_conversion_supported("docx", "mp3") is False
    assert is_conversion_supported("mp4", "docx") is False
