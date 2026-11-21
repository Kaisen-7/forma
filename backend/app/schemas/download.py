from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ProbeRequest(BaseModel):
    url: str = Field(..., description="Target media URL to inspect")


class ProbeResponse(BaseModel):
    platform: str = Field(..., description="Detected platform (e.g. youtube, tiktok, soundcloud)")
    detected_platform_name: Optional[str] = Field(None, description="Human friendly platform name (e.g. 'TikTok', 'Instagram')")
    detected_engine: Optional[str] = Field(None, description="Recommended engine (e.g. 'yt-dlp', 'gallery-dl')")
    media_type: str = Field(..., description="'video', 'audio', or 'photo'")
    title: str = Field(..., description="Media title")
    uploader: str = Field(..., description="Content creator or channel name")
    duration_seconds: Optional[int] = Field(None, description="Media duration in seconds if applicable")
    thumbnail_url: Optional[str] = Field(None, description="URL of thumbnail or preview image")
    available_qualities: List[str] = Field(default_factory=list, description="List of selectable qualities")
    supported_outputs: List[str] = Field(default_factory=list, description="Supported file formats for this platform")
    item_count: int = Field(1, description="Number of items (e.g. 1 for single video, >1 for carousel)")


class DownloadStartRequest(BaseModel):
    url: str = Field(..., description="Target media URL to download")
    mode: str = Field("video_mp4", description="Download mode: 'video_mp4', 'audio_mp3', or 'photo'")
    quality: Optional[str] = Field("1080p", description="Requested resolution (e.g. '1080p', '720p', 'best')")
    audio_bitrate: Optional[str] = Field("320k", description="Audio bitrate for audio mode (e.g. '320k', '192k')")


class DownloadStartResponse(BaseModel):
    job_id: str
    status: str = "queued"


class PlatformDetectRequest(BaseModel):
    url: str = Field(..., description="URL to test for platform matching")


class PlatformDetectResponse(BaseModel):
    matched: bool
    platform: Optional[Dict[str, Any]] = None


class SearchItem(BaseModel):
    id: str = Field(..., description="YouTube video ID")
    title: str = Field(..., description="Video title")
    uploader: str = Field("Unknown", description="Channel / Creator name")
    duration_seconds: Optional[int] = Field(None, description="Video duration in seconds")
    thumbnail_url: Optional[str] = Field(None, description="Video thumbnail image URL")
    url: str = Field(..., description="Canonical YouTube video URL")
    view_count: Optional[int] = Field(None, description="View count if available")


class SearchResponse(BaseModel):
    query: str
    count: int
    results: List[SearchItem] = Field(default_factory=list)

