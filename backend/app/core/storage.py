import json
import logging
import os
import shutil
import time
from pathlib import Path
from typing import Any, Dict, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


class StorageManager:
    """
    Manages local filesystem workspace for temporary conversion and download jobs.
    """

    def __init__(self, base_dir: Optional[str] = None):
        self.base_dir = Path(base_dir or settings.STORAGE_DIR)
        if not settings.LITE_MODE:
            self.base_dir.mkdir(parents=True, exist_ok=True)

    def get_job_dir(self, job_id: str, create: bool = True) -> Path:
        """
        Get directory for a specific job.
        """
        job_dir = self.base_dir / job_id
        if create:
            job_dir.mkdir(parents=True, exist_ok=True)
        return job_dir

    def delete_job_dir(self, job_id: str) -> bool:
        """
        Delete a job directory and all its contents.
        """
        job_dir = self.base_dir / job_id
        if job_dir.exists() and job_dir.is_dir():
            shutil.rmtree(job_dir, ignore_errors=True)
            return True
        return False

    def get_job_result_file(self, job_id: str) -> Optional[Path]:
        """
        Locate the output result file inside the job directory.
        Files starting with 'result_' or the non-input file is considered the output.
        """
        job_dir = self.base_dir / job_id
        if not job_dir.exists() or not job_dir.is_dir():
            return None

        # Look for explicit result file marker first
        for item in job_dir.iterdir():
            if item.is_file() and item.name.startswith("result_"):
                return item

        # Look for any file not named 'input_*' or 'meta.json'
        for item in job_dir.iterdir():
            if item.is_file() and not item.name.startswith("input_") and item.name != "meta.json":
                return item

        return None

    def cleanup_expired_jobs(self, ttl_seconds: Optional[int] = None) -> int:
        """
        Remove job directories that are older than ttl_seconds.
        """
        ttl = ttl_seconds if ttl_seconds is not None else settings.FILE_TTL_SECONDS
        now = time.time()
        removed_count = 0

        if not self.base_dir.exists():
            return 0

        for item in self.base_dir.iterdir():
            if item.is_dir():
                try:
                    mtime = item.stat().st_mtime
                    if (now - mtime) > ttl:
                        shutil.rmtree(item, ignore_errors=True)
                        removed_count += 1
                        logger.info(f"Cleaned up expired job directory: {item.name}")
                except Exception as e:
                    logger.warning(f"Error inspecting/cleaning directory {item}: {e}")

        return removed_count


class JobStateManager:
    """
    Manages job states using Redis when connected, falling back to local JSON files.
    """

    def __init__(self):
        self._redis_client: Optional[Any] = None
        self._memory_store: Dict[str, Dict[str, Any]] = {}
        if not settings.LITE_MODE:
            self._init_redis()

    def _init_redis(self):
        try:
            import redis

            client = redis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=2)
            client.ping()
            self._redis_client = client
            logger.info("Connected to Redis successfully.")
        except Exception as e:
            self._redis_client = None
            logger.warning(f"Redis unavailable, using local memory state fallback: {e}")

    def get_redis(self) -> Optional[Any]:
        if settings.LITE_MODE:
            return None
        if self._redis_client is None:
            self._init_redis()
        return self._redis_client

    def init_job(self, job_id: str, meta: Optional[Dict[str, Any]] = None) -> None:
        """Initialize a job record with queued state."""
        data = {
            "job_id": job_id,
            "status": "queued",
            "progress": 0,
            "message": "Enqueued in processing pipeline...",
            **(meta or {}),
        }
        self.set_job(job_id, data)

    def complete_job(self, job_id: str, result: Dict[str, Any]) -> None:
        """Mark a job as completed with its resulting download payload."""
        self.update_job(
            job_id,
            {
                "status": "completed",
                "progress": 100,
                "message": "Job finished successfully.",
                "result": result,
            },
        )

    def fail_job(self, job_id: str, error: str) -> None:
        """Mark a job as failed with an error message."""
        self.update_job(
            job_id,
            {
                "status": "failed",
                "progress": 0,
                "error": error,
                "message": f"Failed: {error}",
            },
        )

    def set_job(self, job_id: str, data: Dict[str, Any], ttl_seconds: Optional[int] = None) -> None:
        ttl = ttl_seconds if ttl_seconds is not None else settings.FILE_TTL_SECONDS
        client = self.get_redis()

        payload = {
            k: (json.dumps(v) if isinstance(v, (dict, list, bool)) else str(v))
            for k, v in data.items()
        }

        if client:
            try:
                client.hset(f"job:{job_id}", mapping=payload)
                client.expire(f"job:{job_id}", ttl)
                return
            except Exception as e:
                logger.warning(f"Redis set failed, falling back to memory: {e}")

        # In-memory fallback
        self._memory_store[job_id] = data

    def update_job(self, job_id: str, updates: Dict[str, Any]) -> None:
        client = self.get_redis()
        if client:
            try:
                payload = {
                    k: (json.dumps(v) if isinstance(v, (dict, list, bool)) else str(v))
                    for k, v in updates.items()
                }
                client.hset(f"job:{job_id}", mapping=payload)
                return
            except Exception as e:
                logger.warning(f"Redis update failed, falling back to memory: {e}")

        if job_id in self._memory_store:
            self._memory_store[job_id].update(updates)
        else:
            self._memory_store[job_id] = updates

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        client = self.get_redis()
        if client:
            try:
                raw = client.hgetall(f"job:{job_id}")
                if raw:
                    result: Dict[str, Any] = {}
                    for k, v in raw.items():
                        try:
                            result[k] = json.loads(v)
                        except (json.JSONDecodeError, TypeError):
                            if v.isdigit():
                                result[k] = int(v)
                            else:
                                result[k] = v
                    return result
            except Exception as e:
                logger.warning(f"Redis get failed, falling back to memory: {e}")

        return self._memory_store.get(job_id)

    def delete_job(self, job_id: str) -> bool:
        client = self.get_redis()
        deleted = False
        if client:
            try:
                deleted = bool(client.delete(f"job:{job_id}"))
            except Exception:
                pass

        if job_id in self._memory_store:
            del self._memory_store[job_id]
            deleted = True

        return deleted


storage_manager = StorageManager()
job_state_manager = JobStateManager()
