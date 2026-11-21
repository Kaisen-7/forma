import pytest
from app.core.security import (
    sanitize_filename,
    validate_file_size,
    validate_safe_url,
)


def test_anti_ssrf_rejects_loopback_and_private_ips():
    # Loopback
    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://127.0.0.1/test")

    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://localhost:8000")

    # RFC 1918 Private Ranges
    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://192.168.1.1/admin")

    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://10.0.0.5/api")

    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://172.16.0.1/secret")

    # AWS/Cloud Metadata IP
    with pytest.raises(ValueError, match="forbidden|restricted|anti-SSRF"):
        validate_safe_url("http://169.254.169.254/latest/meta-data/")


def test_anti_ssrf_rejects_disallowed_schemes():
    with pytest.raises(ValueError, match="Invalid URL scheme"):
        validate_safe_url("ftp://example.com/file.zip")

    with pytest.raises(ValueError, match="Invalid URL scheme"):
        validate_safe_url("file:///etc/passwd")


def test_anti_ssrf_allows_public_https_urls():
    url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    # Assuming public DNS is available
    try:
        assert validate_safe_url(url) == url
    except ValueError as e:
        # If offline or gaierror in closed test sandbox, check error was resolution
        assert "Could not resolve" in str(e)


def test_sanitize_filename_prevents_directory_traversal():
    assert sanitize_filename("../../../etc/passwd") == "passwd"
    assert sanitize_filename("..\\..\\windows\\system32\\cmd.exe") == "cmd.exe"
    assert sanitize_filename("safe_file.mp4") == "safe_file.mp4"
    assert sanitize_filename("complex:name?*test.docx") == "complex_name__test.docx"


def test_validate_file_size():
    # 10 MB should pass
    validate_file_size(10 * 1024 * 1024, max_mb=500)

    # 501 MB should fail
    with pytest.raises(ValueError, match="exceeds limit"):
        validate_file_size(501 * 1024 * 1024, max_mb=500)
