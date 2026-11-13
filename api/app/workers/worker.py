"""Background worker (arq). Run with:  uv run arq app.workers.worker.WorkerSettings"""

import logging

from arq import cron
from arq.connections import RedisSettings

from app.config import settings
from app.db import SessionLocal
from app.models import AiSummary
from app.services import ai, alerts

log = logging.getLogger(__name__)


