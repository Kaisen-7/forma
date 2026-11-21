from fastapi import APIRouter

from app.api.v1.convert import router as convert_router
from app.api.v1.download import router as download_router
from app.api.v1.jobs import router as jobs_router
from app.api.v1.qr import router as qr_router

api_router = APIRouter()

api_router.include_router(download_router)
api_router.include_router(convert_router)
api_router.include_router(jobs_router)
api_router.include_router(qr_router)
