"""PRALAY Celery application instance.

Currently no periodic tasks are registered — this module exists so that the
`worker` and `beat` compose services can start cleanly. Add tasks here as
background jobs (e.g. scheduled risk recomputation, alert dispatch) are built.
"""
from celery import Celery

from app.core.config import settings

celery_app = Celery(
    "pralay",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_track_started=True,
)


@celery_app.task(name="pralay.ping")
def ping() -> str:
    return "pong"
