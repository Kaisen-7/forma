from celery import Celery
from celery.schedules import crontab
from app.core.config import settings

celery_app = Celery(
    "modul_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_soft_time_limit=600,  # 10 minutes max execution
    task_time_limit=660,
    worker_concurrency=2,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "cleanup-expired-files-every-5-minutes": {
            "task": "app.workers.tasks.cleanup_expired_files_task",
            "schedule": 300.0,  # Run every 5 minutes (300 seconds)
        },
    },
)
