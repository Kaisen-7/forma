from typing import Optional
from pydantic import BaseModel, Field


class JobResult(BaseModel):
    filename: str
    size_bytes: int
    download_url: str
    expires_at: Optional[str] = None


class JobResponse(BaseModel):
    job_id: str
    status: str = Field(..., description="'queued' | 'processing' | 'completed' | 'failed'")
    progress: int = Field(0, description="Percentage of completion (0 - 100)")
    message: Optional[str] = None
    result: Optional[JobResult] = None
    error: Optional[str] = None
