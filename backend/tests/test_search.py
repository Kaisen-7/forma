import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_search_youtube_endpoint_empty_query():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/download/search?query=")
        assert resp.status_code == 422  # Validation error min_length=1


@pytest.mark.asyncio
async def test_search_youtube_endpoint_real():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/download/search?query=evaluasi+hindia&limit=3")
        assert resp.status_code == 200
        data = resp.json()
        assert data["query"] == "evaluasi hindia"
        assert "results" in data
        assert len(data["results"]) >= 1
        first = data["results"][0]
        assert "id" in first
        assert "title" in first
        assert "url" in first
        assert "hindia" in first["title"].lower() or "evaluasi" in first["title"].lower()
