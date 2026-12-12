import ipaddress
import re
import socket
from pathlib import Path
from urllib.parse import urlparse
import mimetypes


def is_ip_restricted(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """
    Check if an IP address belongs to private, loopback, link-local, multicast,
    or otherwise restricted/internal network ranges (Anti-SSRF).
    """
    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return True

    # Carrier-grade NAT (100.64.0.0/10)
    cgnat_net = ipaddress.ip_network("100.64.0.0/10")
    if ip.version == 4 and ip in cgnat_net:
        return True

    # IPv4 mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
    if ip.version == 6 and ip.ipv4_mapped:
        return is_ip_restricted(ip.ipv4_mapped)

    return False


def validate_safe_url(url: str) -> str:
    """
    Validate that a given URL is safe to fetch and does not resolve to
    internal/private network infrastructure (Anti-SSRF).
    """
    if not url or not isinstance(url, str):
        raise ValueError("URL must be a non-empty string.")

    parsed = urlparse(url.strip())

    if parsed.scheme.lower() not in ("http", "https"):
        raise ValueError(f"Invalid URL scheme '{parsed.scheme}'. Only HTTP and HTTPS are allowed.")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("URL must contain a valid hostname.")

    # Check direct IP literals first
    try:
        ip = ipaddress.ip_address(hostname)
        if is_ip_restricted(ip):
            raise ValueError(f"Direct connection to private/restricted IP '{hostname}' is forbidden.")
        return url
    except ValueError as e:
        if "forbidden" in str(e):
            raise
        # Not an IP literal, continue to DNS resolution

    # Resolve domain to all resolved IP addresses
    try:
        addr_info = socket.getaddrinfo(hostname, None, socket.AF_UNSPEC, socket.SOCK_STREAM)
    except socket.gaierror:
        raise ValueError(f"Could not resolve host '{hostname}'.")

    if not addr_info:
        raise ValueError(f"No address records found for '{hostname}'.")

    for family, _, _, _, sockaddr in addr_info:
        ip_str = sockaddr[0]
        try:
            resolved_ip = ipaddress.ip_address(ip_str)
            if is_ip_restricted(resolved_ip):
                raise ValueError(
                    f"Host '{hostname}' resolves to restricted IP '{ip_str}' (anti-SSRF policy)."
                )
        except ValueError as err:
            if "anti-SSRF" in str(err):
                raise
            continue

    return url


def sanitize_filename(filename: str) -> str:
    """
    Sanitize an uploaded or generated filename to prevent directory traversal
    and illegal characters.
    """
    if not filename:
        return "unnamed_file"

    # Strip directory paths (handle both POSIX '/' and Windows '\' separators)
    base_name = Path(filename.replace("\\", "/")).name

    # Replace forbidden chars with underscore
    sanitized = re.sub(r'[\\/*?:"<>|]', "_", base_name)
    # Remove control characters
    sanitized = re.sub(r"[\x00-\x1f\x7f-\x9f]", "", sanitized)
    # Strip leading/trailing dots and spaces
    sanitized = sanitized.strip(". ")

    if not sanitized:
        return "unnamed_file"

    # Truncate overly long names while preserving extension
    max_len = 120
    if len(sanitized) > max_len:
        p = Path(sanitized)
        ext = p.suffix
        stem = p.stem[: max_len - len(ext)]
        sanitized = f"{stem}{ext}"

    return sanitized


def validate_file_size(size_bytes: int, max_mb: int = 500) -> None:
    """
    Verify that file size does not exceed the allowed maximum.
    """
    max_bytes = max_mb * 1024 * 1024
    if size_bytes > max_bytes:
        raise ValueError(f"File size ({size_bytes / (1024 * 1024):.1f} MB) exceeds limit of {max_mb} MB.")


def sniff_mime_type(file_path: Path | str) -> str:
    """
    Detect MIME type from file content using libmagic or fallback to mimetypes.
    """
    path = Path(file_path)
    if not path.exists():
        return "application/octet-stream"

    from app.core.config import settings

    if not settings.LITE_MODE:
        try:
            import magic  # python-magic

            detected = magic.from_file(str(path), mime=True)
            if detected:
                return detected
        except Exception:
            pass

    # Fallback to extension-based lookup
    guess, _ = mimetypes.guess_type(path.name)
    return guess or "application/octet-stream"
