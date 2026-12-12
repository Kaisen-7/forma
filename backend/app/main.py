import datetime
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("modul")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.LITE_MODE:
        logger.info("FORMA Backend online in Vercel Lite mode (ephemeral per-request storage).")
    else:
        from app.core.storage import storage_manager

        # Startup: ensure storage directory is initialized and perform initial cleanup
        storage_manager.base_dir.mkdir(parents=True, exist_ok=True)
        cleaned = storage_manager.cleanup_expired_jobs()
        logger.info(
            f"FORMA Backend online. Initialized storage at {storage_manager.base_dir}. Cleaned {cleaned} expired jobs."
        )
    yield
    # Shutdown
    logger.info("FORMA Backend shutting down.")


app = FastAPI(
    title="FORMA Media & File Utility API",
    description="High-performance, utility-first media downloader and universal file converter backend.",
    version="2.4.0",
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

# Healthcheck endpoint
@app.get("/health", tags=["Diagnostic"])
async def health_check():
    return {
        "status": "ok",
        "service": "FORMA Backend Engine",
        "version": "2.4.0",
        "mode": "lite" if settings.LITE_MODE else "full",
        "timestamp": datetime.datetime.utcnow().isoformat() + "Z",
    }


# Include V1 API Router
app.include_router(api_router, prefix=settings.API_V1_PREFIX)
