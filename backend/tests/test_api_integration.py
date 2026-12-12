import io
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import settings
from app.core.storage import job_state_manager, storage_manager
from app.main import app


@pytest.mark.asyncio
async def test_health_endpoint():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"
        assert "version" in data


@pytest.mark.asyncio
async def test_download_platforms_catalog():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/download/platforms")
        assert resp.status_code == 200
        categories = resp.json()
        assert len(categories) >= 5
        cat_ids = [c["id"] for c in categories]
        assert "social_short_video" in cat_ids
        assert "streaming_long_video" in cat_ids


@pytest.mark.asyncio
async def test_download_detect_endpoint():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Known platform URL
        resp = await client.post(
            "/api/v1/download/detect",
            json={"url": "https://www.tiktok.com/@test/video/12345"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["matched"] is True
        assert data["platform"]["id"] == "tiktok"

        # Unknown URL
        resp2 = await client.post(
            "/api/v1/download/detect",
            json={"url": "https://some-unknown-site.xyz/page"},
        )
        assert resp2.status_code == 200
        assert resp2.json()["matched"] is False


@pytest.mark.asyncio
async def test_download_probe_ssrf_rejection():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # SSRF loopback attempt
        resp = await client.post(
            "/api/v1/download/probe",
            json={"url": "http://127.0.0.1:8000/internal"},
        )
        assert resp.status_code == 400
        detail = resp.json()["detail"].lower()
        assert any(k in detail for k in ["forbidden", "private", "blocked", "loopback"])


@pytest.mark.skipif(settings.LITE_MODE, reason="Async job endpoints disabled in Vercel Lite mode")
@pytest.mark.asyncio
async def test_jobs_status_and_download_flow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Non-existent job
        resp = await client.get("/api/v1/jobs/job_nonexistent_99999")
        assert resp.status_code == 404

        # Create a mock completed job in storage manager
        job_id = "job_test_e2e_valid"
        job_dir = storage_manager.get_job_dir(job_id)
        mock_file = job_dir / "sample_output.txt"
        mock_file.write_text("FORMA lossless test content", encoding="utf-8")

        job_state_manager.init_job(job_id, {"type": "test"})
        job_state_manager.complete_job(
            job_id,
            {
                "filename": "sample_output.txt",
                "size_bytes": len("FORMA lossless test content"),
                "download_url": f"/api/v1/jobs/{job_id}/download",
            },
        )

        # Check job status endpoint
        resp_status = await client.get(f"/api/v1/jobs/{job_id}")
        assert resp_status.status_code == 200
        status_data = resp_status.json()
        assert status_data["status"] == "completed"
        assert status_data["result"]["filename"] == "sample_output.txt"

        # Check file download endpoint
        resp_dl = await client.get(f"/api/v1/jobs/{job_id}/download")
        assert resp_dl.status_code == 200
        assert resp_dl.content == b"FORMA lossless test content"


@pytest.mark.skipif(settings.LITE_MODE, reason="Async convert/start endpoint disabled in Vercel Lite mode")
@pytest.mark.asyncio
async def test_convert_start_json_to_yaml():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        sample_json = b'{"name": "FORMA", "status": "active"}'
        files = {
            "file": ("config.json", io.BytesIO(sample_json), "application/json")
        }
        data = {"target_format": "yaml"}

        resp = await client.post("/api/v1/convert/start", data=data, files=files)
        assert resp.status_code == 202
        res_data = resp.json()
        assert "job_id" in res_data
        assert res_data["target_format"] == "yaml"
