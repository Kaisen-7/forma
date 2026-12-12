import io
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path
from unittest.mock import patch

import pytest
import yaml
from httpx import ASGITransport, AsyncClient
from PIL import Image

from app.api.v1 import convert as convert_module
from app.core.config import Settings, settings
from app.main import app


def test_lite_mode_config_flags(monkeypatch):
    monkeypatch.delenv("FORMA_LITE", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    assert Settings(_env_file=None).LITE_MODE is False

    monkeypatch.setenv("VERCEL", "1")
    assert Settings(_env_file=None).LITE_MODE is True

    monkeypatch.setenv("FORMA_LITE", "0")
    assert Settings(_env_file=None).LITE_MODE is False

    monkeypatch.setenv("FORMA_LITE", "1")
    monkeypatch.delenv("VERCEL", raising=False)
    assert Settings(_env_file=None).LITE_MODE is True


def test_lite_mode_startup_no_forbidden_imports():
    """Verify celery, redis, gallery_dl, and magic are never imported at startup in lite mode."""
    code = (
        "import os, sys; "
        "os.environ['FORMA_LITE']='1'; "
        "from app.main import app; "
        "bad = [m for m in ('celery','redis','gallery_dl','magic') if m in sys.modules]; "
        "assert not bad, f'Forbidden imports in lite mode: {bad}'; "
        "paths = set(app.openapi()['paths'].keys()); "
        "assert '/api/v1/convert' in paths; "
        "assert '/api/v1/download/file' in paths; "
        "assert '/api/v1/convert/start' not in paths; "
        "assert '/api/v1/download/start' not in paths; "
        "assert '/api/v1/jobs/{job_id}' not in paths"
    )
    backend_dir = str(Path(__file__).resolve().parent.parent)
    res = subprocess.run(
        [sys.executable, "-c", code],
        cwd=backend_dir,
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, f"Subprocess failed: {res.stderr}\n{res.stdout}"


@pytest.mark.asyncio
async def test_lite_health_and_qr(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        health_resp = await client.get("/health")
        assert health_resp.status_code == 200
        assert health_resp.json()["status"] == "ok"
        assert health_resp.json()["mode"] == "lite"

        qr_resp = await client.get("/api/v1/qr/raw?content=https://forma.vercel.app&format=png")
        assert qr_resp.status_code == 200
        assert qr_resp.headers["content-type"] == "image/png"


@pytest.mark.asyncio
async def test_lite_convert_image_png_to_jpg(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    buf = io.BytesIO()
    Image.new("RGBA", (24, 24), (232, 76, 30, 200)).save(buf, format="PNG")
    buf.seek(0)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "jpg"},
            files={"file": ("sample.png", buf, "image/png")},
        )
        assert resp.status_code == 200
        assert "attachment" in resp.headers.get("content-disposition", "")
        assert "sample.jpg" in resp.headers.get("content-disposition", "")
        assert resp.content[:3] == b"\xff\xd8\xff"


@pytest.mark.asyncio
async def test_lite_convert_data_json_to_yaml(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    payload = b'{"app": "FORMA", "mode": "vercel-lite", "features": ["qr", "convert"]}'

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "yaml"},
            files={"file": ("config.json", io.BytesIO(payload), "application/json")},
        )
        assert resp.status_code == 200
        assert "config.yaml" in resp.headers.get("content-disposition", "")
        parsed = yaml.safe_load(resp.text)
        assert parsed["app"] == "FORMA"
        assert parsed["mode"] == "vercel-lite"


@pytest.mark.asyncio
async def test_lite_convert_data_md_to_html_and_json_to_toml(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        md_resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "html"},
            files={"file": ("readme.md", io.BytesIO(b"# Title\n\n- item 1\n"), "text/markdown")},
        )
        assert md_resp.status_code == 200
        assert "<h1>Title</h1>" in md_resp.text
        assert "<li>item 1</li>" in md_resp.text

        toml_resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "toml"},
            files={"file": ("meta.json", io.BytesIO(b'{"name":"forma","port":8000}'), "application/json")},
        )
        assert toml_resp.status_code == 200
        assert 'name = "forma"' in toml_resp.text
        assert "port = 8000" in toml_resp.text


@pytest.mark.asyncio
async def test_lite_convert_archive_zip_to_targz(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("hello.txt", "hello forma lite")
        zf.writestr("nested/data.json", '{"ok": true}')
    zip_buf.seek(0)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "tar.gz"},
            files={"file": ("bundle.zip", zip_buf, "application/zip")},
        )
        assert resp.status_code == 200
        assert "bundle.tar.gz" in resp.headers.get("content-disposition", "")

        out_buf = io.BytesIO(resp.content)
        with tarfile.open(fileobj=out_buf, mode="r:gz") as tf:
            names = sorted(m.name for m in tf.getmembers() if m.isreg())
            assert names == ["hello.txt", "nested/data.json"]


@pytest.mark.asyncio
async def test_lite_convert_archive_rejects_traversal(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("../escape.txt", "bad")
    zip_buf.seek(0)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "tar.gz"},
            files={"file": ("evil.zip", zip_buf, "application/zip")},
        )
        assert resp.status_code == 400
        assert "traversal" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_lite_convert_rejects_over_4mb_upload(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    monkeypatch.setattr(convert_module.settings, "LITE_MAX_UPLOAD_MB", 4)
    oversized = b"x" * (4 * 1024 * 1024 + 1024)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "md"},
            files={"file": ("large.txt", io.BytesIO(oversized), "text/plain")},
        )
        assert resp.status_code == 413
        assert "4 mb" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_lite_convert_rejects_unsupported_docx(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/convert",
            data={"target_format": "pdf"},
            files={"file": ("report.docx", io.BytesIO(b"PK\x03\x04dummy"), "application/octet-stream")},
        )
        assert resp.status_code == 400
        detail = resp.json()["detail"].lower()
        assert "vercel lite" in detail
        assert "docker" in detail


@pytest.mark.asyncio
async def test_lite_download_file_rejects_photo_mode_and_ssrf(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp_photo = await client.post(
            "/api/v1/download/file",
            json={"url": "https://www.instagram.com/p/C3abc123xyz/", "mode": "photo"},
        )
        assert resp_photo.status_code == 400
        assert "vercel lite" in resp_photo.json()["detail"].lower()

        resp_ssrf = await client.post(
            "/api/v1/download/file",
            json={"url": "http://127.0.0.1:8000/secret", "mode": "video_mp4"},
        )
        assert resp_ssrf.status_code == 400


@pytest.mark.asyncio
async def test_lite_download_file_success_and_size_cap(monkeypatch):
    monkeypatch.setattr(settings, "LITE_MODE", True)

    def fake_download_small(url, output_dir, mode, quality, audio_bitrate, max_filesize_bytes=None):
        out = output_dir / "result_demo_clip.mp4"
        out.write_bytes(b"ftypmp42demo")
        return out

    def fake_download_huge(url, output_dir, mode, quality, audio_bitrate, max_filesize_bytes=None):
        out = output_dir / "result_huge_clip.mp4"
        with open(out, "wb") as f:
            f.seek(151 * 1024 * 1024)
            f.write(b"\x00")
        return out

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        with patch("app.api.v1.download.ytdlp_service.download_media", side_effect=fake_download_small):
            resp_ok = await client.post(
                "/api/v1/download/file",
                json={"url": "https://93.184.216.34/video", "mode": "video_mp4", "quality": "720p"},
            )
            assert resp_ok.status_code == 200
            assert resp_ok.content == b"ftypmp42demo"
            assert "demo_clip.mp4" in resp_ok.headers.get("content-disposition", "")

        with patch("app.api.v1.download.ytdlp_service.download_media", side_effect=fake_download_huge):
            resp_big = await client.post(
                "/api/v1/download/file",
                json={"url": "https://93.184.216.34/video", "mode": "video_mp4", "quality": "1080p"},
            )
            assert resp_big.status_code == 413
            assert "150 mb" in resp_big.json()["detail"].lower()
