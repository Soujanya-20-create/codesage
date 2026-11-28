from celery import Celery

from app.config import settings

celery_app = Celery("reponexus", broker=settings.REDIS_URL, backend=settings.REDIS_URL)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_soft_time_limit=settings.ANALYSIS_TIMEOUT_SEC,
    task_time_limit=settings.ANALYSIS_TIMEOUT_SEC + 30,
    include=["app.tasks.analyze_snapshot"],
)
