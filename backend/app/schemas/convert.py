from typing import Optional
from pydantic import BaseModel, Field


class ConvertStartResponse(BaseModel):
    job_id: str
    original_filename: str
    target_format: str
    status: str = "queued"
