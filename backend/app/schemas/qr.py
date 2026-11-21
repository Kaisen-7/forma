from typing import Optional
from pydantic import BaseModel, Field


class QRGenerateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=4096, description="URL or text content to encode")
    error_correction: str = Field("M", description="Error correction level: 'L', 'M', 'Q', or 'H'")
    box_size: int = Field(10, ge=1, le=50, description="Size of each QR box in pixels")
    border: int = Field(2, ge=0, le=20, description="Margin quiet zone in boxes")
    fill_color: str = Field("#000000", description="Foreground color in hex or named color")
    back_color: str = Field("#FFFFFF", description="Background color in hex or named color")
    format: str = Field("png", description="Output format: 'png' or 'svg'")


class QRGenerateResponse(BaseModel):
    format: str
    data_url: str
    size_bytes: int
    content: str
