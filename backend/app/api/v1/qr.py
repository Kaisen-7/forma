import base64
import io
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, Response, status
import qrcode
import qrcode.image.svg
from qrcode.constants import ERROR_CORRECT_H, ERROR_CORRECT_L, ERROR_CORRECT_M, ERROR_CORRECT_Q

from app.schemas.qr import QRGenerateRequest, QRGenerateResponse

router = APIRouter(prefix="/qr", tags=["QR Code Generator"])

ECC_MAP = {
    "L": ERROR_CORRECT_L,
    "M": ERROR_CORRECT_M,
    "Q": ERROR_CORRECT_Q,
    "H": ERROR_CORRECT_H,
}


def _build_qr(
    content: str,
    error_correction: str = "M",
    box_size: int = 10,
    border: int = 2,
    fill_color: str = "#000000",
    back_color: str = "#FFFFFF",
    out_format: str = "png",
) -> tuple[bytes, str]:
    ecc = ECC_MAP.get(error_correction.upper(), ERROR_CORRECT_M)

    if out_format.lower() == "svg":
        factory = qrcode.image.svg.SvgPathImage
        qr = qrcode.QRCode(
            version=None,
            error_correction=ecc,
            box_size=box_size,
            border=border,
            image_factory=factory,
        )
        qr.add_data(content)
        qr.make(fit=True)
        img = qr.make_image(fill_color=fill_color, back_color=back_color)

        buf = io.BytesIO()
        img.save(buf)
        data = buf.getvalue()
        return data, "image/svg+xml"

    # Default PNG
    qr = qrcode.QRCode(
        version=None,
        error_correction=ecc,
        box_size=box_size,
        border=border,
    )
    qr.add_data(content)
    qr.make(fit=True)

    img = qr.make_image(fill_color=fill_color, back_color=back_color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    data = buf.getvalue()
    return data, "image/png"


@router.post("/generate", response_model=QRGenerateResponse)
async def generate_qr_code(payload: QRGenerateRequest):
    """
    Generate QR code from URL or text with custom styling, returning a data URL.
    """
    try:
        raw_bytes, mime = _build_qr(
            content=payload.content,
            error_correction=payload.error_correction,
            box_size=payload.box_size,
            border=payload.border,
            fill_color=payload.fill_color,
            back_color=payload.back_color,
            out_format=payload.format,
        )

        b64 = base64.b64encode(raw_bytes).decode("ascii")
        data_url = f"data:{mime};base64,{b64}"

        return QRGenerateResponse(
            format=payload.format.lower(),
            data_url=data_url,
            size_bytes=len(raw_bytes),
            content=payload.content,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to generate QR code: {str(e)}",
        )


@router.get("/raw")
async def generate_qr_raw(
    content: str = Query(..., min_length=1, max_length=4096, description="URL or text to encode"),
    format: str = Query("png", pattern="^(png|svg)$", description="png or svg"),
    size: int = Query(10, ge=1, le=50, description="Box size"),
    ecc: str = Query("M", pattern="^[LMQHlmqh]$", description="Error correction"),
    fg: str = Query("#000000", description="Foreground hex color"),
    bg: str = Query("#FFFFFF", description="Background hex color"),
    download: bool = Query(False, description="Whether to trigger file download"),
):
    """
    Direct streaming endpoint for QR code images (PNG or SVG).
    """
    try:
        raw_bytes, mime = _build_qr(
            content=content,
            error_correction=ecc,
            box_size=size,
            fill_color=fg,
            back_color=bg,
            out_format=format,
        )

        headers = {}
        if download:
            ext = "svg" if format.lower() == "svg" else "png"
            headers["Content-Disposition"] = f'attachment; filename="qrcode.{ext}"'

        return Response(content=raw_bytes, media_type=mime, headers=headers)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to render QR image: {str(e)}",
        )
