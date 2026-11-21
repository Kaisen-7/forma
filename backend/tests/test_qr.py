import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_qr_generate_post_png():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/qr/generate",
            json={
                "content": "https://modul.app/test",
                "format": "png",
                "error_correction": "M",
                "fill_color": "#000000",
                "back_color": "#FFFFFF",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["format"] == "png"
        assert data["data_url"].startswith("data:image/png;base64,")
        assert data["size_bytes"] > 50


@pytest.mark.asyncio
async def test_qr_generate_post_svg():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/qr/generate",
            json={
                "content": "https://github.com",
                "format": "svg",
                "error_correction": "H",
                "fill_color": "#E84C1E",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["format"] == "svg"
        assert data["data_url"].startswith("data:image/svg+xml;base64,")


@pytest.mark.asyncio
async def test_qr_raw_get_png():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/qr/raw?content=https://modul.app&format=png")
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "image/png"
        assert len(resp.content) > 100


@pytest.mark.asyncio
async def test_qr_raw_get_svg():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/qr/raw?content=https://modul.app&format=svg&fg=%23E84C1E")
        assert resp.status_code == 200
        assert "image/svg+xml" in resp.headers["content-type"]
        assert b"<svg" in resp.content
